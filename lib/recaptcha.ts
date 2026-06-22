/**
 * reCAPTCHA v3 サーバー検証。
 *
 * 環境変数:
 * - RECAPTCHA_SECRET_KEY: Google reCAPTCHA のシークレット
 *   未設定なら検証をスキップする（dev/preview 想定）。
 * - RECAPTCHA_MIN_SCORE: 最小スコア。未設定時は 0.5。
 */

export type RecaptchaResult =
  | { ok: true; skipped?: boolean; score?: number }
  | { ok: false; reason: string };

type SiteVerifyResponse = {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
};

export async function verifyRecaptcha(
  token: string | undefined | null,
  expectedAction = "submit",
): Promise<RecaptchaResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    return { ok: true, skipped: true };
  }
  if (!token) {
    return { ok: false, reason: "missing_token" };
  }

  const minScore = Number.parseFloat(
    process.env.RECAPTCHA_MIN_SCORE ?? "0.5",
  );

  const params = new URLSearchParams({ secret, response: token });
  let res: Response;
  try {
    res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
  } catch {
    return { ok: false, reason: "verify_request_failed" };
  }
  if (!res.ok) {
    return { ok: false, reason: `verify_http_${res.status}` };
  }
  const data = (await res.json()) as SiteVerifyResponse;
  if (!data.success) {
    return {
      ok: false,
      reason: `verify_failed:${(data["error-codes"] ?? []).join(",")}`,
    };
  }
  if (data.action && data.action !== expectedAction) {
    return { ok: false, reason: `action_mismatch:${data.action}` };
  }
  if (typeof data.score === "number" && data.score < minScore) {
    return { ok: false, reason: `low_score:${data.score}` };
  }
  return { ok: true, score: data.score };
}
