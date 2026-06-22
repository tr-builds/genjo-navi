# SEOオウンドメディア 自動化パイプライン

`docs/automation-pipeline.md` の設計を実装したもの。Phase 1〜7 を順次実行して、KW選定〜MDX生成〜品質採点〜公開〜公開後処理までをワンコマンドで通す。

**既定で完全無料運用**（Gemini API 無料枠を使用）。月60本（2/日）の運用なら無料枠の 1〜2割しか使わない。
品質を盛りたいときだけ `PIPELINE_PROVIDER=anthropic` で Claude Opus 4.7 に切替可能（有料）。

## 動作確認スモークテスト（API疎通だけ確認、無料）

```bash
npx tsx scripts/pipeline/smoke-test.ts
# ✅ gemini/gemini-2.5-flash-lite (2.13s) in:20 out:1
# 返答: こんにちは
```

これで Gemini API の鍵と疎通だけを確認できる。失敗するなら `.env.local` の `GEMINI_API_KEY` を見直す。

## クイックスタート

```bash
# .env.local に GEMINI_API_KEY を設定済みの前提

# 1) ドライラン（git ops 一切なし、書き出しと品質採点まで実行）
npm run pipeline:dry

# 2) ローカルコミットまで（push はしない）
npm run pipeline:commit

# 3) git push まで（Vercel 自動デプロイがトリガされる）
npm run pipeline:publish

# 4) KW を直接指定
npm run pipeline -- --keyword "原状回復 退去立会い" --category basic --slug taikyo-tachiai

# 5) 特定 Phase だけ再実行（例: Phase 5 採点ループだけやり直す）
npm run pipeline -- --phase 5 --run 20260509-220000-abcd
```

## Phase 構成

| Phase | ファイル | 役割 | 主要 API |
|:---:|:---|:---|:---|
| 1 | `phases/01-keyword.ts` | KW選定（CSV未着手 or Claude提案） | Claude |
| 2 | `phases/02-research.ts` | SERP取得・H2抽出 | fetch (Google) |
| 3 | `phases/03-outline.ts` | 共通6-7割+独自3-4割のH2構成 | Claude |
| 4 | `phases/04-write.ts` | MDX生成 + AIトーン修正ループ | Claude |
| 5 | `phases/05-quality.ts` | 5エージェント並列採点 + 修正ループ | Claude (5並列) |
| 6 | `phases/06-publish.ts` | git stage/commit/push | git |
| 7 | `phases/07-postpublish.ts` | Indexing API + Sheetsログ + KPI追記 | Google APIs (任意) |

## 中間データ

各 run は `automation/runs/<runId>/` に以下を保存する：

- `phase-1.json` 〜 `phase-7.json` — 各 Phase の出力 JSON
- `phase-99.json` — 最終サマリ
- `log.jsonl` — JSONL 形式の実行ログ
- `article-log.jsonl` — Sheets API 鍵未配置時のフォールバック

特定 Phase だけ再実行したい場合は `--run <runId>` で同じディレクトリを指定すれば、それまでの出力をリストアして該当 Phase から走り出す。

## 安全弁

- **デフォルトは git stage まで**。`--commit` / `--push` を明示しない限り `main` を勝手に進めない
- **dry-run** で MDX 書き出しと採点までは実行可能
- **Phase 5** の合格点未達の場合は MDX を保存しつつ `kpi-feedback.md` に「要手動レビュー」フラグを残す
- **Google API 鍵未配置** はエラーにせず警告ログで素通し（鍵は後から段階的に投入可能）

## 品質スコアの目安

5エージェント採点は10項目×2点の binary 採点で、合計100点。仕様書既定値は95だが、provider によって実態が異なる:

| Provider | 1回目の典型スコア | 推奨 threshold |
|:---|:---|:---|
| **Gemini 2.5 Flash**（無料） | 70-85 / 100 | `--threshold 80` 推奨 |
| Claude Opus 4.7（有料） | 90-100 / 100 | `--threshold 95`（既定） |

Gemini で 95 を狙うと修正ループが maxLoops 回しても届かず「要手動レビュー」フラグが立つことが多い。**80 を目安にすると無理なく自動公開できる**。
品質を厳格に保ちたい記事だけ Claude（`PIPELINE_PROVIDER=anthropic`）に切り替える運用が現実的。

## 既存 `scripts/generate-articles.ts` との関係

| | `generate-articles.ts` | `pipeline/` |
|:---|:---|:---|
| 入力 | `scripts/keywords.csv` をバッチ処理 | 1 KW を Phase 通しで深く処理 |
| 構成 | プロンプト1発で MDX 生成 | Phase 3 で構成案 → Phase 4 で本文 |
| 品質 | frontmatter 検証のみ | 5エージェント採点 + 修正ループ |
| 公開 | ファイル書き出しのみ | git push まで |
| 用途 | 大量初期投入 | 日次の追加・運用 |

両方併存可能。バッチ初期投入は `generate-articles.ts`、デイリー運用は `pipeline/` という分担想定。

## 不足機能（API契約後の拡張先）

- Ahrefs API → Phase 1/2 で SERP・KD・Volume が取れるようになる
- X / YouTube API → Phase 2 に一次情報収集を追加
- 画像生成 API → Phase 6 直前にアイキャッチ + 図解生成を挟む（Gemini Imagen が無料枠あり）
- Google Sheets / Indexing API → 鍵を `credentials/` に置けば Phase 7 が自動で fallthrough → API 呼び出しに切り替わる

## LLM プロバイダ切替

| 環境変数 | 値 | 効果 |
|:---|:---|:---|
| `PIPELINE_PROVIDER` | `gemini`（既定） | Gemini API 無料枠 |
| `PIPELINE_PROVIDER` | `anthropic` | Claude Opus 4.7（要 ANTHROPIC_API_KEY、$20-50/本） |

`lib/llm.ts` の `MODEL_MAP` を編集すれば、effort 別にモデルを差し替え可能。例えば日常運用は Gemini、重要KWだけ Claude にしたい場合は同じ `.env.local` の `PIPELINE_PROVIDER` を変えて再実行するだけ。
