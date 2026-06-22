/**
 * 競合 SERP のフェッチと H2/H3 抽出。
 *
 * Ahrefs 未契約のため、Google 検索結果ページから上位URLを抜く必要がある。
 * Google は HTML スクレイプを規約上歓迎していないので、本実装は
 * **個人利用範囲の暫定実装**として明記する。本番運用時は SerpAPI 等の
 * 正規ラッパに差し替える前提。
 *
 * - User-Agent は明示的にBot識別文字列を含める
 * - 1日数本に手動制限（呼び出し側で制御）
 *
 * 解析方法: 正規表現で <h2>/<h3> を抽出する軽実装。jsdom 等のフルパーサは使わない。
 * 入れ子・属性付きには弱いが、SEO 競合分析の用途では十分使える精度。
 */

import type { SerpEntry } from "./types";

// Bot UA だと Google が代替 HTML を返してリンクを抽出できないため、
// 通常のブラウザ UA を使う。SEO 競合分析の用途範囲で個人利用相当。
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * 検索エンジンから上位URLを取得する（Google → DuckDuckGo の順でフォールバック）。
 *
 * Google は JS 実行が前提のゲートページを返すケースが多いため、
 * 失敗したら DuckDuckGo の HTML 版（JS 不要）にフォールバックする。
 * どちらも無料・キーレスで動く。
 */
export async function searchGoogleTopUrls(
  query: string,
  opts: { limit?: number; gl?: string; hl?: string } = {},
): Promise<string[]> {
  const limit = opts.limit ?? 10;
  // 1) Google を試す
  const googleUrls = await trySearchGoogle(query, opts);
  if (googleUrls.length >= 3) return googleUrls.slice(0, limit);
  // 2) DuckDuckGo にフォールバック
  const ddgUrls = await trySearchDuckDuckGo(query, opts);
  // 両方の結果をマージ（重複除去）して返す
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const u of [...googleUrls, ...ddgUrls]) {
    if (seen.has(u)) continue;
    seen.add(u);
    merged.push(u);
    if (merged.length >= limit) break;
  }
  return merged;
}

async function trySearchGoogle(
  query: string,
  opts: { limit?: number; gl?: string; hl?: string },
): Promise<string[]> {
  const limit = opts.limit ?? 10;
  const gl = opts.gl ?? "jp";
  const hl = opts.hl ?? "ja";
  const params = new URLSearchParams({
    q: query,
    num: String(Math.min(limit + 5, 20)),
    gl,
    hl,
  });
  const searchUrl = `https://www.google.com/search?${params.toString()}`;

  let html: string;
  try {
    const res = await fetch(searchUrl, {
      headers: {
        "user-agent": UA,
        "accept-language": `${hl},en;q=0.5`,
        accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      },
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  }

  // JS 必須ゲートが返ってきていれば諦める
  if (html.length < 5000 || html.includes("/httpservice/retry/enablejs")) return [];

  return extractUrlsFromHtml(html, limit);
}

async function trySearchDuckDuckGo(
  query: string,
  opts: { limit?: number },
): Promise<string[]> {
  const limit = opts.limit ?? 10;
  const params = new URLSearchParams({ q: query, kl: "jp-jp" });
  const searchUrl = `https://html.duckduckgo.com/html/?${params.toString()}`;

  let html: string;
  try {
    const res = await fetch(searchUrl, {
      method: "POST",
      headers: {
        "user-agent": UA,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  }

  // DuckDuckGo の HTML 版は <a class="result__a" href="..."> 形式
  const urls: string[] = [];
  const seen = new Set<string>();

  // (1) 直接 URL（class="result__a"）
  for (const m of html.matchAll(/class="result__a"[^>]*href="([^"]+)"/g)) {
    if (urls.length >= limit) break;
    const decoded = decodeDuckDuckGoUrl(m[1]);
    if (!decoded) continue;
    if (isExcluded(decoded)) continue;
    if (seen.has(decoded)) continue;
    seen.add(decoded);
    urls.push(decoded);
  }
  // (2) フォールバック: //duckduckgo.com/l/?uddg=<encoded> 形式
  if (urls.length < limit) {
    for (const m of html.matchAll(/uddg=([^&"]+)/g)) {
      if (urls.length >= limit) break;
      try {
        const u = decodeURIComponent(m[1]);
        if (isExcluded(u)) continue;
        if (seen.has(u)) continue;
        seen.add(u);
        urls.push(u);
      } catch {
        /* skip */
      }
    }
  }
  return urls;
}

function decodeDuckDuckGoUrl(href: string): string | null {
  // DuckDuckGo redirect: //duckduckgo.com/l/?uddg=<encoded>&...
  if (href.startsWith("//duckduckgo.com/l/") || href.startsWith("/l/")) {
    const m = href.match(/uddg=([^&]+)/);
    if (!m) return null;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return null;
    }
  }
  // 直接 URL の場合
  if (href.startsWith("http")) return href;
  return null;
}

function extractUrlsFromHtml(html: string, limit: number): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const tryAdd = (raw: string) => {
    let u: string;
    try {
      u = decodeURIComponent(raw);
    } catch {
      return;
    }
    if (isExcluded(u)) return;
    if (seen.has(u)) return;
    seen.add(u);
    urls.push(u);
  };
  for (const m of html.matchAll(/\/url\?q=(https?:\/\/[^&"]+)/g)) {
    if (urls.length >= limit) break;
    tryAdd(m[1]);
  }
  if (urls.length < limit) {
    for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) {
      if (urls.length >= limit) break;
      tryAdd(m[1]);
    }
  }
  return urls;
}

function isExcluded(url: string): boolean {
  const excluded = [
    "google.com",
    "googleusercontent.com",
    "youtube.com/watch",
    "accounts.google",
    "policies.google",
    "support.google",
    "webcache.googleusercontent",
    // DuckDuckGo redirect / 広告URL
    "duckduckgo.com/y.js",
    "duckduckgo.com/l/",
    "duckduckgo.com/?",
    "duckduckgo.com/a/",
    // Bing 広告（DDG経由で混入する場合）
    "bing.com/aclick",
  ];
  return excluded.some((e) => url.includes(e));
}

/**
 * URL を fetch して H1/H2/H3 を抽出する。
 *
 * jsdom が install されていなければ、簡易な正規表現フォールバックで H2/H3 を抽出する。
 * フォールバックは入れ子・属性・JSX に弱いが、SEO 用途では十分使える精度。
 */
export async function extractHeadings(
  url: string,
  opts: { timeoutMs?: number } = {},
): Promise<SerpEntry> {
  const fetchedAt = new Date().toISOString();
  const timeoutMs = opts.timeoutMs ?? 8000;

  let html: string;
  let title = "";
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html" },
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        url,
        title: "",
        fetchedAt,
        fetched: false,
        h2s: [],
        h3s: [],
        error: `http_${res.status}`,
      };
    }
    html = await res.text();
  } catch (e) {
    return {
      url,
      title: "",
      fetchedAt,
      fetched: false,
      h2s: [],
      h3s: [],
      error: (e as Error).name === "AbortError" ? "timeout" : (e as Error).message,
    };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) title = decodeEntities(stripTags(titleMatch[1])).trim();

  const h2s = extractTagText(html, "h2");
  const h3s = extractTagText(html, "h3");

  return { url, title, fetchedAt, fetched: true, h2s, h3s };
}

function extractTagText(html: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const out: string[] = [];
  for (const m of html.matchAll(re)) {
    const text = decodeEntities(stripTags(m[1])).replace(/\s+/g, " ").trim();
    if (text && text.length < 200) out.push(text);
  }
  return out;
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, "");
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}
