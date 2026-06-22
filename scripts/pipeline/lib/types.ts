/**
 * パイプライン全体で共有する型定義。
 *
 * 各 Phase の入出力をここに集約することで、Phase 間のデータ受け渡しを
 * 型安全にし、`automation/runs/<runId>/phase-N.json` に保存・復元する際の
 * スキーマも自動的にここに揃える。
 */

import type { ArticleCategory, ArticleFaq } from "../../../lib/mdx";

/* ==========================================================================
   ランコンテキスト
   ========================================================================== */

export type PipelineOptions = {
  /** Phase 6 で MDX 書き出しまでに留め、git commit/push を一切行わない */
  dryRun: boolean;
  /** Phase 6 で git commit を行う（デフォルト false） */
  autoCommit: boolean;
  /** Phase 6 で git push まで行う（デフォルト false、autoCommit が true の時のみ有効） */
  autoPush: boolean;
  /** Phase 5 の合格点（デフォルト 95） */
  qualityThreshold: number;
  /** Phase 5 の修正ループ最大回数（デフォルト 3） */
  maxQualityLoops: number;
  /** 公開先サイトのベース URL（Phase 7 で使用） */
  siteUrl: string;
};

export type RunContext = {
  /** ランID（YYYYMMDD-HHmmss-xxxx） */
  runId: string;
  /** ISO 8601 開始時刻 */
  startedAt: string;
  /** プロジェクトルート（process.cwd() = genjo-navi/） */
  rootDir: string;
  /** automation/runs/<runId> の絶対パス */
  runDir: string;
  options: PipelineOptions;
};

/* ==========================================================================
   Phase 1: KW 選定
   ========================================================================== */

export type KeywordPlan = {
  keyword: string;
  intent: string;
  category: ArticleCategory;
  targetChars: number;
  slug: string;
  /** どこから来たキーワードか（記録用） */
  source: "csv-pending" | "claude-suggest" | "user-arg";
  /** Phase 1 で得た補足メモ（Claude 提案の理由など） */
  note?: string;
};

/* ==========================================================================
   Phase 2: リサーチ
   ========================================================================== */

export type SerpEntry = {
  url: string;
  title: string;
  /** 取得時刻 ISO */
  fetchedAt: string;
  /** ページ全文取得に成功したか */
  fetched: boolean;
  h2s: string[];
  h3s: string[];
  /** 取得失敗時の理由 */
  error?: string;
};

export type AuthoritySource = {
  url: string;
  title: string;
  /** 何の用途で参照するか（例: "国交省ガイドライン本則"） */
  relevance: string;
};

export type TweetEntry = {
  url: string;
  /** @username（@ 抜きの id 部分のみ） */
  authorHandle?: string;
  authorName?: string;
  /** ツイート本文（oEmbed の HTML から抽出） */
  text?: string;
  /** 投稿日（ISO 形式が取れれば） */
  postedAt?: string;
  /** 取得方法。oembed が成功 / serp-snippet のみ / 失敗 */
  source: "oembed" | "serp-snippet" | "failed";
  error?: string;
};

export type YouTubeEntry = {
  videoId: string;
  url: string;
  title: string;
  channelTitle?: string;
  publishedAt?: string;
  /** 再生数（取得できれば） */
  viewCount?: number;
  /** 字幕全文（取得失敗時は undefined） */
  transcript?: string;
  /** 字幕取得失敗の理由 */
  transcriptError?: string;
};

export type ResearchPack = {
  keyword: string;
  /** 検索結果上位（最大10件、取得失敗もエントリは残す） */
  serp: SerpEntry[];
  /** 固定の権威ソース（国交省ガイドライン等） */
  authorities: AuthoritySource[];
  primarySources: {
    /** X (Twitter) 投稿。SERP→oEmbed で取得（無料）。失敗時は空配列 */
    twitter: TweetEntry[];
    /** YouTube 関連動画 + 字幕。Data API + yt-dlp（無料）。失敗時は空配列 */
    youtube: YouTubeEntry[];
  };
};

/* ==========================================================================
   Phase 3: 設計
   ========================================================================== */

export type OutlineH2 = {
  title: string;
  /** "common" = 検索意図の核心、"unique" = 独自パート */
  coverage: "common" | "unique";
  /** 採用理由（共通: 出現率n/10、独自: 自社強み） */
  rationale: string;
  /** H3 サブ見出し（0-5個程度） */
  h3: string[];
  /** このH2で使う主要ソース（提携8社データ・国交省・編集部見解 等） */
  primarySource?: string;
};

export type Outline = {
  keyword: string;
  category: ArticleCategory;
  slug: string;
  /** 32字以内 */
  title: string;
  /** 120字以内 */
  description: string;
  h2: OutlineH2[];
  /** 内部リンク候補（パス） */
  internalLinks: string[];
  /** 外部リンク候補（権威ソース） */
  externalLinks: AuthoritySource[];
  /** FAQ 種（5問前後、回答は Phase 4 で本文と整合させる） */
  faqSeed: Array<{ q: string; a?: string }>;
  /** companies.json の有効 slug */
  relatedCompanies: string[];
};

/* ==========================================================================
   Phase 4: 執筆
   ========================================================================== */

export type WrittenArticle = {
  /** 書き出した MDX の絶対パス */
  mdxPath: string;
  /** 本文文字数（frontmatter 除く） */
  bodyChars: number;
  /** AI トーンチェックの結果（NG 表現の出現回数） */
  toneCheckHits: Record<string, number>;
  /** トーン修正ループの試行回数 */
  toneLoops: number;
  /** Claude 生成の経過秒数（合計） */
  elapsedSec: number;
  /** frontmatter のバリデート結果 */
  frontmatterValid: boolean;
  frontmatterIssues: string[];
};

/* ==========================================================================
   Phase 5: 5 エージェント品質採点
   ========================================================================== */

export type AgentName = "design" | "seo" | "editor" | "expert" | "persona";

export type AgentScoreDetail = {
  /** 評価項目名（10項目 × 2点） */
  criterion: string;
  /** 0 or 2（合格/不合格の2値） */
  score: 0 | 2;
  comment?: string;
};

export type AgentScore = {
  agent: AgentName;
  /** 0-20（10項目の合計） */
  total: number;
  details: AgentScoreDetail[];
  /** 不合格項目（修正ループで Claude に渡す） */
  failedCriteria: string[];
};

export type QualityReport = {
  scores: Record<AgentName, AgentScore>;
  /** 5エージェント合計（0-100） */
  total: number;
  /** options.qualityThreshold を超えたか */
  passes: boolean;
  /** 修正ループ回数 */
  loops: number;
  /** 最終ループ後も不合格だった項目（要手動レビュー） */
  remainingIssues: string[];
};

/* ==========================================================================
   Phase 6: 公開
   ========================================================================== */

export type PublishResult = {
  /** content/articles/<cat>/<slug>.mdx */
  mdxPath: string;
  /** git add まで実行したか */
  staged: boolean;
  /** git commit まで実行したか */
  committed: boolean;
  /** git push まで実行したか */
  pushed: boolean;
  commitSha?: string;
  /** Phase 7 で使う公開URL */
  publicUrl: string;
};

/* ==========================================================================
   Phase 7: 公開後処理
   ========================================================================== */

export type PostPublishResult = {
  indexingApi: { ok: boolean; reason?: string };
  sheetsApi: { ok: boolean; reason?: string };
  kpiFeedbackUpdated: boolean;
};

/* ==========================================================================
   FAQ（再エクスポート、Phase 4 で使う）
   ========================================================================== */

export type { ArticleFaq };
