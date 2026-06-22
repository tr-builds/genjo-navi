<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# genjo-navi プロジェクトのルール

## プロジェクト概要

- サイト名: 原状回復ナビ（genjo-navi）
- URL: https://genjo-navi.jp/
- ジャンル: オフィス原状回復・B工事の比較メディア
- ターゲット: 中小〜中堅企業の総務担当者

## 技術スタック

- Next.js 16（App Router、Turbopack）
- TypeScript（strict mode）
- Tailwind CSS v4
- shadcn/ui（base-nova preset）
- MDX（next-mdx-remote）
- Vercel デプロイ

## コーディング規約

- React Server Components が基本
- `"use client"` は最小限（インタラクションが必要な箇所のみ）
- 型は `interface` ではなく `type` を使用
- Tailwind の arbitrary values は避け、theme token を使う
- shadcn/ui のコンポーネントを優先利用
- 画像は必ず `next/image` で最適化
- リンクは `next/link` を使用
- `console.log` を本番コードに残さない

## デザイン規約

- ブランドカラー: ネイビー（`#1e3a5f`）+ アクセントオレンジ（`#f59e0b`）
- フォント: Noto Sans JP + Inter
- レスポンシブ完全対応
- ダークモード対応（`next-themes` + Tailwind の `dark:` バリアント併用）

## オウンドメディア自動化パイプライン

KW選定〜記事生成〜品質採点〜公開を自動化する 7 Phase パイプラインを `scripts/pipeline/` に実装済み。
**既定で完全無料運用**（Gemini API 無料枠）。仕様: `docs/automation-pipeline.md`。

### 完全自動運用（GitHub Actions）

`.github/workflows/auto-content.yml` で **毎日 5:00 JST に1本自動生成→公開**。
GEMINI_API_KEY を repo secret に登録済み。手動トリガは:
```bash
gh workflow run auto-content.yml --repo your-org/genjo-navi
gh workflow run auto-content.yml --repo your-org/genjo-navi -f keyword="..." -f category=basic -f slug=...
```

実行ログ: `gh run list --workflow=auto-content.yml` / `gh run view <id> --log`
無効化: `.github/workflows/auto-content.yml` の `schedule:` をコメントアウトして commit。

### ローカル手動実行

| ユーザー指示 | 実行コマンド |
|:---|:---|
| 「記事を1本書いて（dry-run）」 | `npm run pipeline:dry` |
| 「記事を書いてローカルにコミット」 | `npm run pipeline:commit` |
| 「記事を書いて公開」 | `npm run pipeline:publish` |
| 「○○というKWで記事を書いて」 | `npm run pipeline -- --keyword "..." --category <cat> --slug <slug>` |
| 「Phase N だけやり直し」 | `npm run pipeline -- --phase N --run <runId>` |
| 「Claudeで品質を盛りたい」 | `PIPELINE_PROVIDER=anthropic npm run pipeline:dry`（要 ANTHROPIC_API_KEY） |

ルール:
- 既定 LLM は Gemini（無料）。Claude を使う時だけ `PIPELINE_PROVIDER=anthropic` を環境変数で指定
- 公開（`--push`）はローカル手動実行時には明示指示があった時のみ。デフォルトは `--commit` 無しの stage まで
- GH Actions 経由は常に commit + push（cloud で安全に動くため）
- Gemini の現実的な品質スコアは 70-85/100。デフォルト合格点は 80（Claude 利用時は 95）
- 既存の `scripts/generate-articles.ts`（CSV バッチ生成）はパイプラインと併存。大量初期投入用に残す
- `automation/runs/` と `credentials/` は `.gitignore` 対象
