import { z } from "zod";

/* ==========================================================================
   選択肢の定数（client / API / メールテンプレで共用）
   ========================================================================== */
export const PREFECTURES = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県",
  "岐阜県", "静岡県", "愛知県", "三重県",
  "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
  "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県",
  "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
] as const;

export const SIZE_OPTIONS = [
  { value: "small", label: "〜50坪（小規模）" },
  { value: "medium", label: "50〜100坪（中規模）" },
  { value: "large", label: "100〜300坪（中堅）" },
  { value: "xlarge", label: "300坪以上（大規模）" },
] as const;

export const BUILDING_TYPES = [
  { value: "tower", label: "タワービル（高層・グレードA）" },
  { value: "mid", label: "中規模ビル（駅前・グレードB）" },
  { value: "small", label: "小規模ビル（築古・グレードC）" },
] as const;

export const WORK_TYPES = [
  { value: "restore-only", label: "原状回復のみ" },
  { value: "with-b", label: "B工事も含む" },
  { value: "tbd", label: "未確定 / 相談したい" },
] as const;

export const HAS_QUOTE_OPTIONS = [
  { value: "yes", label: "届いている（金額の妥当性を確認したい）" },
  { value: "no", label: "まだ届いていない" },
] as const;

/* ==========================================================================
   Zod schema
   ========================================================================== */
const sizeValues = SIZE_OPTIONS.map((o) => o.value) as [string, ...string[]];
const buildingValues = BUILDING_TYPES.map((o) => o.value) as [string, ...string[]];
const workValues = WORK_TYPES.map((o) => o.value) as [string, ...string[]];
const hasQuoteValues = HAS_QUOTE_OPTIONS.map((o) => o.value) as [string, ...string[]];

export const QuoteFormSchema = z.object({
  /* Step 1: property */
  prefecture: z.string().min(1, "都道府県を選択してください"),
  city: z
    .string()
    .min(1, "市区町村を入力してください")
    .max(60, "60文字以内で入力してください"),
  size: z.enum(sizeValues, { message: "規模を選択してください" }),
  buildingType: z.enum(buildingValues, { message: "ビル種別を選択してください" }),
  exitDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "退去予定日を選択してください"),

  /* Step 2: work */
  workType: z.enum(workValues, { message: "工事区分を選択してください" }),
  hasQuote: z.enum(hasQuoteValues, { message: "選択してください" }),

  /* Step 3: contact + other */
  companyName: z
    .string()
    .min(1, "会社名を入力してください")
    .max(100, "100文字以内で入力してください"),
  contactName: z
    .string()
    .min(1, "担当者名を入力してください")
    .max(60, "60文字以内で入力してください"),
  department: z.string().max(60).optional().or(z.literal("")),
  email: z
    .string()
    .min(1, "メールアドレスを入力してください")
    .email("メールアドレスの形式が正しくありません"),
  phone: z
    .string()
    .min(10, "10桁以上の電話番号を入力してください")
    .regex(/^[0-9\-+()\s]+$/, "数字と -, +, (, ), 空白のみ使用できます"),
  message: z.string().max(2000).optional().or(z.literal("")),
  agree: z.literal(true, {
    message: "プライバシーポリシーへの同意が必要です",
  }),

  /* Optional: comparison ページから渡される選択業者 slug 配列 */
  selectedCompanies: z.array(z.string()).optional(),

  /* Optional: reCAPTCHA v3 トークン（site key 設定時のみ送信される） */
  recaptchaToken: z.string().max(4096).optional(),
});

export type QuoteFormValues = z.infer<typeof QuoteFormSchema>;

/* ==========================================================================
   各ステップで検証するフィールド名
   ========================================================================== */
export const STEP_FIELDS: ReadonlyArray<ReadonlyArray<keyof QuoteFormValues>> =
  [
    ["prefecture", "city", "size", "buildingType", "exitDate"],
    ["workType", "hasQuote"],
    ["companyName", "contactName", "email", "phone", "agree"],
  ] as const;

export const STEP_LABELS = ["物件情報", "工事情報", "連絡先"] as const;
