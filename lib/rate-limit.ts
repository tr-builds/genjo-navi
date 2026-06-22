/**
 * シンプルな in-memory レートリミッター。
 *
 * - キー: IP（バケットを跨いで共有されない）
 * - 制限: 指定時間内に N リクエストまで
 *
 * 注意（本番運用時）:
 * Vercel/Lambda 系の serverless 環境では、関数インスタンスごとに
 * メモリが分かれるため厳密な分散制限にはならない。1インスタンス内での
 * バースト抑制と、ローカル/CI 環境での挙動確認用と割り切る。
 * 厳密な分散制限が要るタイミングで Upstash Ratelimit などへ差し替える。
 */

type Bucket = { count: number; resetAt: number };

const STORE = new Map<string, Bucket>();

/** 累積メモリ抑制のため、定期的に古いエントリを掃除する */
function gc(now: number) {
  if (STORE.size < 5000) return;
  for (const [k, v] of STORE) {
    if (v.resetAt <= now) STORE.delete(k);
  }
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
};

export function checkRateLimit(
  key: string,
  max: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  gc(now);

  const cur = STORE.get(key);
  if (!cur || cur.resetAt <= now) {
    const resetAt = now + windowMs;
    STORE.set(key, { count: 1, resetAt });
    return { ok: true, remaining: max - 1, resetAt };
  }

  if (cur.count >= max) {
    return { ok: false, remaining: 0, resetAt: cur.resetAt };
  }

  cur.count += 1;
  return { ok: true, remaining: max - cur.count, resetAt: cur.resetAt };
}

/**
 * Next.js の Request から最善努力で client IP を取得する。
 * Vercel/CDN 経由なら x-forwarded-for / x-real-ip を尊重する。
 */
export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}
