import { NextResponse } from "next/server";
import { Resend } from "resend";

import { COMPANIES } from "@/lib/companies";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyRecaptcha } from "@/lib/recaptcha";
import {
  BUILDING_TYPES,
  HAS_QUOTE_OPTIONS,
  QuoteFormSchema,
  SIZE_OPTIONS,
  WORK_TYPES,
  type QuoteFormValues,
} from "@/lib/validation/quote-form";

/** 同一IPからの送信は10分間に5回まで */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

/* ==========================================================================
   POST /api/quote
   - レート制限（同一IP 10分5回）
   - reCAPTCHA v3 検証（site key 設定時のみ強制）
   - body を Zod で検証
   - 運営者へメール送信（RESEND_API_KEY が無い環境では console に出力するだけ）
   - 将来: 提携工事会社への自動配信は dispatchToPartners() 内で実装
   - 個人情報は永続化しない（メール送信後はメモリから消える）
   ========================================================================== */
export async function POST(request: Request) {
  /* ---------- 1) レート制限 ---------- */
  const ip = getClientIp(request);
  const rl = checkRateLimit(`quote:${ip}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rl.ok) {
    const retrySec = Math.ceil((rl.resetAt - Date.now()) / 1000);
    return NextResponse.json(
      {
        ok: false,
        error: "短時間に複数回送信されました。しばらく経ってから再度お試しください。",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, retrySec)),
          "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(rl.resetAt / 1000)),
        },
      },
    );
  }

  /* ---------- 2) Body 受信 ---------- */
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "リクエスト本文の解析に失敗しました" },
      { status: 400 },
    );
  }

  const parsed = QuoteFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "入力内容に誤りがあります",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const values = parsed.data;

  /* ---------- 3) reCAPTCHA 検証（site key 設定時のみ強制） ---------- */
  const captcha = await verifyRecaptcha(values.recaptchaToken, "quote_submit");
  if (!captcha.ok) {
    console.warn(`[/api/quote] recaptcha rejected (${captcha.reason}) ip=${ip}`);
    return NextResponse.json(
      {
        ok: false,
        error: "ボット検証に失敗しました。ページを再読み込みしてお試しください。",
      },
      { status: 400 },
    );
  }

  /* ---------- 4) 通知送信 ---------- */
  try {
    await Promise.all([
      notifyAdmin(values),
      dispatchToPartners(values), // 現状は no-op
    ]);
  } catch (err) {
    console.error("[/api/quote] notification failed:", err);
    return NextResponse.json(
      { ok: false, error: "通知の送信に失敗しました。時間をおいて再度お試しください。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, success: true });
}

/* ==========================================================================
   運営者通知メール
   ========================================================================== */
async function notifyAdmin(values: QuoteFormValues): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const adminTo = process.env.QUOTE_ADMIN_EMAIL ?? "admin@genjo-navi.jp";
  const fromAddress =
    process.env.QUOTE_FROM_EMAIL ?? "noreply@genjo-navi.jp";

  const subject = `【一括見積もり依頼】${values.companyName} 様（${values.contactName}様）`;
  const text = renderAdminEmailText(values);

  if (!apiKey) {
    // 環境変数未設定時はログ出力のみ（ローカル / プレビュー環境）
    console.info(
      "[/api/quote] RESEND_API_KEY 未設定のため送信をスキップしました。本来送られる内容:\n" +
        `--- subject ---\n${subject}\n--- body ---\n${text}\n----------`,
    );
    return;
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: fromAddress,
    to: adminTo,
    replyTo: values.email,
    subject,
    text,
  });
  if (error) throw new Error(error.message);
}

/* ==========================================================================
   提携業者へのディスパッチ（将来実装）
   現在は選択された業者slug をログ出力するのみ。
   実装時:
     - companies テーブル (DB) から各社の通知先メール / API endpoint を取得
     - 並列で送信（失敗は per-partner で独立、運営者通知は止めない）
   ========================================================================== */
async function dispatchToPartners(values: QuoteFormValues): Promise<void> {
  if (!values.selectedCompanies?.length) return;
  const matched = COMPANIES.filter((c) =>
    values.selectedCompanies!.includes(c.slug),
  );
  console.info(
    `[/api/quote] partner dispatch (TODO): ${matched.map((c) => c.name).join(" / ")}`,
  );
  // TODO: Resend で各社に同内容を送信、または HTTP POST
}

/* ==========================================================================
   メール本文（プレーンテキスト）
   ========================================================================== */
function renderAdminEmailText(v: QuoteFormValues): string {
  const sizeLabel = SIZE_OPTIONS.find((o) => o.value === v.size)?.label ?? v.size;
  const buildingLabel =
    BUILDING_TYPES.find((o) => o.value === v.buildingType)?.label ?? v.buildingType;
  const workLabel = WORK_TYPES.find((o) => o.value === v.workType)?.label ?? v.workType;
  const hasQuoteLabel =
    HAS_QUOTE_OPTIONS.find((o) => o.value === v.hasQuote)?.label ?? v.hasQuote;
  const selected =
    v.selectedCompanies && v.selectedCompanies.length > 0
      ? COMPANIES.filter((c) => v.selectedCompanies!.includes(c.slug))
          .map((c) => `- ${c.name}`)
          .join("\n")
      : "（指定なし）";

  return [
    "原状回復ナビから一括見積もり依頼が届きました。",
    "",
    "■ 物件情報",
    `所在地: ${v.prefecture} ${v.city}`,
    `規模: ${sizeLabel}`,
    `ビル種別: ${buildingLabel}`,
    `退去予定日: ${v.exitDate}`,
    "",
    "■ 工事情報",
    `工事区分: ${workLabel}`,
    `見積受領: ${hasQuoteLabel}`,
    "",
    "■ 連絡先",
    `会社名: ${v.companyName}`,
    `担当者: ${v.contactName}${v.department ? `（${v.department}）` : ""}`,
    `メール: ${v.email}`,
    `電話: ${v.phone}`,
    "",
    "■ 相談内容",
    v.message?.trim() || "（未記入）",
    "",
    "■ 比較ページから選択された業者",
    selected,
    "",
    "---",
    "このメールは原状回復ナビ /api/quote から自動送信されています。",
  ].join("\n");
}
