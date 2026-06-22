# SEOオウンドメディア 自動化パイプライン（Vercel/MDX 版）

> 元仕様: `/Users/toriirei/Desktop/.../company/SEOメディア/ClaudeCODE指示書 owned-media-automation-setup.md`
> 元仕様は WordPress + Rank Math + REST API 公開を前提に書かれている。本ドキュメントは genjo-navi（Next.js 16 + MDX + Vercel）に **置き換えて運用**するための実装方針を定める。

## 0. このドキュメントの位置付け

- 対象プロジェクト: `genjo-navi`（オフィス原状回復 比較メディア／第1号自動化対象）
- ホスティング: Vercel（git push が即デプロイトリガ）
- 記事保存: リポジトリ内の `content/articles/<category>/<slug>.mdx`
- バージョン管理: git（コミット履歴がそのまま編集履歴）

---

## 1. WordPress版仕様 → Vercel版への対応表

| 元仕様 (Phase 6) | Vercel/MDX での置き換え | 実装場所 |
|:---|:---|:---|
| `POST /wp-json/wp/v2/posts` で投稿 | `content/articles/<cat>/<slug>.mdx` を `fs.writeFile` | `scripts/pipeline/phases/06-publish.ts` |
| `POST /wp-json/wp/v2/media` で画像UP | `public/images/og/<slug>.png` に直書き or Vercel Blob | `scripts/pipeline/lib/image.ts`（後日） |
| `POST /wp-json/rankmath/v1/updateMeta` | frontmatter の `title` / `description` / `tags`（既に `lib/seo.ts` で `Metadata` に展開） | 不要（現行実装で完結） |
| `POST /wp-json/rankmath/v1/updateSchemas`（FAQPage） | frontmatter `faq[]` → `generateFAQSchema()` で `<JsonLd>` に展開 | 既存 (`app/(marketing)/column/[category]/[slug]/page.tsx`) |
| `featured_media` 設定 | frontmatter `ogImage` → `buildMetadata()` で OGP に展開 | 既存 (`lib/seo.ts`) |
| `status: draft → publish` | `git commit` のみ = draft 相当 / `git push` = 公開 | `scripts/pipeline/phases/06-publish.ts` |
| WP管理画面でのプレビュー | `npm run dev` でローカル `/column/<cat>/<slug>` に即反映 | 開発時のみ |
| パーマリンク `/%category%/%postname%/` | App Router `app/(marketing)/column/[category]/[slug]/page.tsx` | 既存 |

WordPress の REST/Rank Math 経由の作業はすべて「**MDXのfrontmatterへの値の埋め込み**」で代替できる。すでに記事レンダリング側 (`page.tsx` + `lib/seo.ts`) はこのフォーマットを前提に作られているため、**書き出し以降は何も変更しない**。

---

## 2. 利用可能 API と未契約 API

| API | 状態 | パイプラインでの役割 | 備考 |
|:---|:---|:---|:---|
| **Gemini API（無料）** | ✅ 既定プロバイダ | 記事生成・採点・H2構成 | `gemini-2.5-flash` / `flash-lite`、月60本程度なら無料枠で十分 |
| Anthropic Claude API | 任意 | 高品質オプション | `PIPELINE_PROVIDER=anthropic` で切替（有料、$20-50/本） |
| Google Sheets API | ⚠ 鍵未配置 | 記事作成ログ・KPI蓄積 | 鍵配布まで `automation/runs/<runId>/article-log.jsonl` に追記 |
| Google Indexing API | ⚠ 鍵未配置 | 公開後の即時インデックス登録 | 鍵配布までスキップ＋警告ログ |
| GA4 Data API / GSC API | ⚠ 鍵未配置 | KPIレポート | 同上 |
| Ahrefs API | ❌ 未契約 | KW調査・SERP分析 | **WebFetch** で Google→DuckDuckGoフォールバック + 上位記事のH2抽出（Phase 3） |
| X API v2 | ❌ 未契約（高額） | 一次情報（投稿） | **DuckDuckGo の `site:twitter.com OR site:x.com` 検索 → X oEmbed API（無料）でツイート本文取得**。質は X API より落ちるが完全無料 |
| YouTube Data API v3 | ✅ 無料枠（要 YOUTUBE_API_KEY） | 一次情報（動画） | 10,000 quota/日 = ~100記事/日まで余裕。yt-dlp（pip）で字幕取得 |
| 画像生成 API | ❌ 未契約 | アイキャッチ・図解 | 当面 `public/images/og/<slug>.png` は無設定 → サイト側のグラデーション fallback で表示済み |

### LLM プロバイダ選択

`scripts/pipeline/lib/llm.ts` に抽象化レイヤーを設置済み。`PIPELINE_PROVIDER` 環境変数で切替:

| Provider | コスト | モデル | 用途 |
|:---|:---|:---|:---|
| `gemini`（既定） | **無料** | gemini-2.5-flash-lite (low) / gemini-2.5-flash (medium/high) | 通常運用、月60本まで余裕 |
| `anthropic` | 有料 | claude-haiku-4-5 (low) / claude-opus-4-7 (medium/high) | 重要記事だけ品質を盛りたい時に |

無料枠（Gemini 2025-2026 時点の数字）:
- gemini-2.5-flash: 10 RPM / 250 RPD / 250k tokens/min
- gemini-2.5-flash-lite: 15 RPM / 1000 RPD

1本あたりの API 呼び出し回数: 概ね 8〜15 回。1日2本でも 30 リクエスト/日 → 余裕で無料枠内。

X / YouTube が無いため、元仕様の「一次情報20%組み込み」は**WebFetchで集めた競合上位記事の引用＋既存提携8社の取材データ・削減事例**で代替する。提携8社のデータは既に `content/data/companies.json` にあり、`relatedCompanies` で各記事に組み込まれている。

---

## 3. パイプライン全体像

```
┌──────────────────────────────────────────────────────────────┐
│ entry: scripts/pipeline/run.ts                                │
│   --slug <s> | --keyword <kw> | --auto                        │
└──────────────────────────────────────────────────────────────┘
        │
        ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Phase 1      │  │ Phase 2      │  │ Phase 3      │
│ KW選定        │→ │ リサーチ      │→ │ 設計          │
│ (簡易版)     │  │ (WebFetch)   │  │ (上位H2抽出)  │
└──────────────┘  └──────────────┘  └──────────────┘
                                              │
                                              ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Phase 6      │  │ Phase 5      │  │ Phase 4      │
│ 公開          │← │ 5エージェント │← │ 執筆          │
│ (git push)   │  │ 採点(95+)    │  │ (Claude生成)  │
└──────────────┘  └──────────────┘  └──────────────┘
        │
        ▼
┌──────────────┐
│ Phase 7      │
│ 公開後処理    │
│ (Index/Sheet)│
└──────────────┘
```

各Phaseは独立した `phases/0X-<name>.ts` ファイルとして実装し、共通インタフェース `PhaseInput → PhaseOutput` を持つ。これにより：
- 任意のPhaseだけ単発実行可能（`--phase 4`）
- Phase間データ受け渡しは型付きJSONで `automation/runs/<runId>/phase-N.json` に保存
- 失敗時は途中から再開可能

---

## 4. ディレクトリ構成（追加分）

元仕様の構成を Vercel/Next.js に合わせて再配置する。

```
genjo-navi/
├── content/articles/<cat>/<slug>.mdx       [既存] 記事本体
├── scripts/
│   ├── generate-articles.ts                [既存] 単発バッチ生成（パイプラインPhase 4の元実装）
│   ├── keywords.csv                        [既存] KW入力
│   └── pipeline/                           [新規]
│       ├── run.ts                            メインエントリ
│       ├── phases/
│       │   ├── 01-keyword.ts
│       │   ├── 02-research.ts
│       │   ├── 03-outline.ts
│       │   ├── 04-write.ts
│       │   ├── 05-quality.ts
│       │   ├── 06-publish.ts
│       │   └── 07-postpublish.ts
│       ├── lib/
│       │   ├── claude.ts                     Anthropic ラッパ（システムプロンプト共通化）
│       │   ├── ai-tone-check.ts              .cursor/rules/article-tone.md の §2 NG表現を grep
│       │   ├── frontmatter.ts                スキーマ検証 + companies.json 整合
│       │   ├── git-publish.ts                git add/commit/push
│       │   ├── google-sheets.ts              Sheets API（オプショナル、鍵未設定時はno-op）
│       │   ├── google-indexing.ts            Indexing API（同上）
│       │   ├── webfetch-serp.ts              競合SERPのfetch + H2抽出
│       │   └── log.ts                        実行ログ（JSONL + コンソール）
│       └── README.md
├── automation/                              [新規]
│   ├── runs/<runId>/                          各実行のPhase間データ・ログ
│   └── kpi-feedback.md                        翌朝のパイプラインが読み込む（仕様書互換）
└── docs/
    ├── seo-strategy.md                      [既存]
    └── automation-pipeline.md               [このドキュメント]
```

---

## 5. Phase別の実装方針

### Phase 1: KW選定（簡易版）

**入力**: なし or `--keyword <kw>`
**出力**: `{ keyword, intent, category, targetChars, slug }`

**ロジック**:
1. `--keyword` 指定 → そのまま採用
2. 未指定 → `scripts/keywords.csv` を読み、`content/articles/<cat>/<slug>.mdx` が無い行を一番上から取得
3. 全行作成済み → Claudeに「現在の14記事の構成 + seo-strategy.md を渡して、`docs/seo-strategy.md` の「アクション一覧」9-2/9-3 から次に書くべき記事を1本提案させる
4. (将来) GSC APIで「表示回数あり / 順位11-30位」のクエリを取得してリライト候補に回す

Ahrefs無しの妥協点: 検索ボリュームの定量データが無いため、Claudeに既存戦略文書を読ませて定性判断を任せる。完全自動化レベルは下がるが、**第1号案件として現実的**。

### Phase 2: リサーチ

**入力**: `{ keyword, ... }`
**出力**: `{ serp: [...], primarySources: { twitter: [...], youtube: [...] }, authorities: [...] }`

**ロジック**（3系統並列実行、全て無料）:
1. **Web SERP**（`lib/webfetch-serp.ts`）: Google → 失敗時は DuckDuckGo にフォールバック。上位10件のH2/H3抽出
2. **X (Twitter)**（`lib/research-x.ts`）: DuckDuckGo で `<KW> site:twitter.com OR site:x.com` 検索 → 各ツイートURLに対し X oEmbed API（無料・認証不要）で本文取得。1記事5-8件
3. **YouTube**（`lib/research-youtube.ts`）: YouTube Data API v3 で関連動画5本検索 → 上位3本に対し yt-dlp で日本語自動字幕（VTT→プレーンテキスト）を取得
4. 国交省ガイドライン等の権威ソースを固定リストとして添付

**E-E-A-T 強化のキモ**:
- 取得したツイート本文・動画字幕は Phase 3 (構成案) と Phase 4 (執筆) のプロンプトに丸ごと注入される
- Phase 4 のプロンプトで「X から最低1件、YouTube から最低1件、本文中で自然に引用」を強制
- 引用形式は blockquote ではなくインラインで自然に組み込み（記事の流れを止めない）

**コスト**: すべて無料。
- X：oEmbed は完全無料・認証不要・公開ツイート限定
- YouTube：10,000 quota/日（無料枠）= 1日 90 記事分、月60本運用なら使用率 2-3%
- 字幕取得：yt-dlp は OSS（GH Actions では `pip install yt-dlp` 1ステップ）

**注意**:
- Google 直接検索は JS ゲートで返ってくることが多い → DuckDuckGo フォールバックで実質OK
- X oEmbed は廃止リスクあり（X 社の方針次第）。失敗したら SERP スニペットで諦める

### Phase 3: 設計

**入力**: Phase 2 の出力
**出力**: `outline: { h2: [{ title, h3: [...], coverage: "common" | "unique", primarySource: "..." }] }`

**ロジック**:
1. Phase 2 で集めた全H2をClaudeに渡す
2. プロンプトで「共通6-7割（出現率50%以上）+ 独自3-4割」を指示
3. 各H2に「使うソース」を紐付け（提携8社データ / 国交省ガイドライン / 編集部の見解）
4. 結果を `automation/runs/<runId>/outline.json` に保存

### Phase 4: 執筆

**入力**: Phase 3 の outline + Phase 1 のメタ
**出力**: `content/articles/<cat>/<slug>.mdx`（draft、未コミット）

**ロジック**:
1. `scripts/generate-articles.ts` の `buildSystemPrompt` を再利用（`.cursor/rules/article-tone.md` を読み込む）
2. ユーザープロンプトで Phase 3 の outline を指定 → Claude API で MDX 生成
3. 生成後、`lib/ai-tone-check.ts` で機械的にNG表現grep
4. NG検出時 → 該当箇所を Claude に指摘して修正させる（最大2回）
5. frontmatter スキーマ検証（`relatedCompanies` の slug が `companies.json` に存在するか等）

### Phase 5: 5エージェント採点

**入力**: Phase 4 の MDX
**出力**: `{ scores: { design, seo, editor, expert, persona }, total, suggestions: [...] }`

**ロジック**:
1. 5エージェント分のプロンプトを `scripts/pipeline/lib/claude.ts` に定数化
2. Anthropic SDK の `Promise.all` で **並列5本** を投げる（各20点満点）
3. 合計95点未満 → 最低スコアエージェントの指摘を Claude に渡して修正 → 該当エージェントのみ再採点
4. 最大3サイクル。3サイクル後も95点未満は MDX を保存しつつ「要手動レビュー」フラグを立ててログ

### Phase 6: 公開（Vercel版）

**入力**: Phase 5 を通過した MDX
**出力**: `git commit + push`、デプロイURL

**ロジック**:
1. MDXファイルを `content/articles/<cat>/<slug>.mdx` に書き込み（既に Phase 4 で書かれている）
2. `git add content/articles/<cat>/<slug>.mdx`
3. `git commit -m "feat(content): publish <slug>\n\nAuto-generated by pipeline runId=<id>, score=<total>"`
4. `git push origin main`
5. Vercel が自動デプロイ → デプロイURL は `vercel ls` 等で取得（オプショナル）
6. `--draft` オプション指定時はコミットせず保存のみ（人間レビュー用）

**重要**: 自動コミット&プッシュは破壊的に近い操作なので、デフォルトは **`--commit` 明示が無い限り stage まで** とする。CIが回る本番リポジトリで暴走しないため。

### Phase 7: 公開後処理

**入力**: Phase 6 のコミット情報
**出力**: ログ更新

**ロジック**:
1. Indexing API で `https://genjo-navi.jp/column/<cat>/<slug>` を `URL_UPDATED` として通知
2. Google Sheets「記事作成ログ」タブに行追加（鍵未設定なら `automation/runs/<runId>/sheet-row.json` に保存）
3. `automation/kpi-feedback.md` を更新（成功パターン蓄積。当面は手動運用と並行）

---

## 6. 環境変数

`.env.local` に以下を追加（既存 `.env.production.example` と統合）：

```bash
# === 必須（パイプライン基本動作） ===
ANTHROPIC_API_KEY=sk-ant-...

# === オプショナル（Phase 7、鍵未設定でもパイプラインは動く） ===
GOOGLE_SHEETS_CREDENTIALS_PATH=./credentials/sheets-service-account.json
PIPELINE_SHEET_ID=1xxxxxxxxxxxxxxxxx
GOOGLE_INDEXING_CREDENTIALS_PATH=./credentials/indexing-service-account.json

# === パイプライン挙動制御 ===
PIPELINE_SITE_URL=https://genjo-navi.jp
PIPELINE_AUTO_COMMIT=false   # true で Phase 6 が自動コミット
PIPELINE_AUTO_PUSH=false     # true で git push まで実行
PIPELINE_QUALITY_THRESHOLD=95
PIPELINE_MAX_QUALITY_LOOPS=3
```

`credentials/` は `.gitignore` 対象。

---

## 7. 実行コマンド（package.json スクリプト）

```bash
# 全Phase通し（CSVの未着手1本を処理）
npm run pipeline

# キーワード指定
npm run pipeline -- --keyword "原状回復 退去立会い"

# 特定Phaseのみ実行（直前のrun結果から再開）
npm run pipeline -- --phase 5 --run <runId>

# Phase 6 の自動コミット&プッシュまで
npm run pipeline -- --commit --push

# ドライラン（書き出し・コミット一切なし、ログのみ）
npm run pipeline -- --dry-run
```

---

## 8. 安全弁（仕様書には無いが Vercel 運用で必要なもの）

| リスク | 対策 |
|:---|:---|
| 自動でmainに直接pushして本番事故 | デフォルト `--commit` 無し / `--push` 無し。明示時のみ |
| AI生成記事が量産されてサイト品質低下 | Phase 5 の95点ゲート + Helpful Content System対策（仕様書 §6） |
| Google検索結果スクレイプの規約リスク | 1日数本まで・headerはBot明示・将来SerpAPI移行 |
| Claude APIコスト暴走 | dry-run / phase別実行 / `--max-runs N` オプション |
| 既存品質14記事との文体差異 | `.cursor/rules/article-tone.md` をシステムプロンプトに必ず注入（既存 generate-articles.ts と同方式） |
| companies.jsonに存在しないslugを参照 | Phase 4の frontmatter 検証で reject |

---

## 9. 仕様書からの意図的な省略

以下は本第1号運用ではスコープアウト：

- WordPress / Rank Math 連携（不要）
- X API / YouTube API 一次情報収集（API未契約）
- AI画像生成（API未契約、現行サイトはグラデーションfallbackで表示崩れなし）
- 5タブのスプレッドシート全部（鍵配布までは「記事作成ログ」だけJSON代替）
- 週次最適化（Phase 8相当、まずデイリー運用を確立してから）

これらは将来 API キー/予算が確保できた段階で個別Phaseとして追加する。
