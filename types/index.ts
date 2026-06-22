/**
 * 共有ドメイン型のエクスポート集約。
 * 実装側（lib/, components/）はこのファイルから型を import すること。
 */

export type PricingModel = "成果報酬" | "月額固定" | "時間制" | "業務報酬";
export type CompanyScale = "小規模" | "中規模" | "大規模";

export type Company = {
  id: string;
  slug: string;
  name: string;
  /**
   * ロゴ画像パス。各社から提供されたロゴを利用する想定。
   * 慣例: `/images/companies/<slug>.svg`（推奨）または絶対 URL。
   * 空文字のままなら頭文字＋ブランドカラーの initial フォールバックを描画する。
   */
  logo: string;
  pricingModel: PricingModel;
  /** 表示用の料金詳細（"¥10,000〜¥18,000 / 坪" や "削減額の20〜30%" 等） */
  pricingDetail: string;
  /** 平均削減率（%）。例: 32 */
  averageReductionRate: number;
  /** 累計実績件数 */
  totalCases: number;
  /** 対応エリア（"東京23区" / "首都圏" / "全国" 等） */
  areas: string[];
  /** 対応規模 */
  scales: CompanyScale[];
  /** 強み（短い句を3点ほど） */
  strengths: string[];
  /** 留意点・苦手領域 */
  weaknesses: string[];
  /** 200字程度の紹介文 */
  description: string;
  /** 公式サイトURL */
  websiteUrl: string;
  /** 5点満点 */
  rating: number;
};

/* ==========================================================================
   Review (詳細ページ専用の追加データ — content/companies/<slug>.mdx)
   構造化フィールドは companies.json を Single Source of Truth とし、
   こちらは詳細ページにだけ必要な情報を持つ。
   ========================================================================== */

/** レーダーチャートの 5 軸（5点満点）。 */
export type CompanyRatingDetail = {
  /** コスト */
  cost: number;
  /** スピード */
  speed: number;
  /** 専門性 */
  expertise: number;
  /** サポート */
  support: number;
  /** 実績 */
  results: number;
};

export type CompanyCase = {
  /** 例: "オフィス移転に伴う原状回復費 32%削減" */
  title: string;
  /** 物件規模・業種など 例: "都内 IT企業 / 80坪" */
  scale: string;
  /** 例: "320万円→218万円（32%減）" */
  reduction: string;
  description: string;
};

export type CompanyReview = {
  slug: string;
  ratingDetail: CompanyRatingDetail;
  cases: CompanyCase[];
  recommendedFor: string[];
  /** OGP/カードに使う 30 字程度の要約 */
  ogTagline?: string;
  /** MDX raw body（frontmatter を除いた markdown） */
  source: string;
};

/** ソートのキー */
export type CompanySortKey =
  | "default"
  | "pricingModel"
  | "averageReductionRate"
  | "totalCases"
  | "rating";
