/**
 * X (Twitter) の一次情報を無料で取りに行く。
 *
 * 戦略:
 *   1. DuckDuckGo で `<KW> site:twitter.com OR site:x.com` を検索
 *   2. ヒットした各ツイートURLに対し X oEmbed API を叩いて本文を取得
 *      - https://publish.twitter.com/oembed?url=<tweetUrl>
 *      - 認証不要・無料
 *      - 公開ツイートに限る（鍵垢は取れない、それでOK）
 *   3. oEmbed が失敗（廃止/レート制限）なら SERP スニペットで諦め
 *
 * 制限:
 *   - X API Basic ($200/月) と比べ取得本文が短い・古いツイート優先
 *   - 鍵付きツイートは取れない
 *   - 1記事あたり 5-10 件取得が現実的
 */

import type { TweetEntry } from "./types";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** ツイートURL の正規表現（id を24桁まで許容、x.com/twitter.com 両対応） */
const TWEET_URL_RE = /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/([A-Za-z0-9_]+)\/status(?:es)?\/(\d{6,24})/gi;

export async function searchTweets(
  keyword: string,
  opts: { limit?: number } = {},
): Promise<TweetEntry[]> {
  const limit = opts.limit ?? 8;

  // (1) DuckDuckGo で twitter.com / x.com 限定検索
  const tweetUrls = await searchDuckDuckGoForTweets(keyword, limit);
  if (tweetUrls.length === 0) return [];

  // (2) oEmbed で本文取得（並列）
  const results = await Promise.all(tweetUrls.map((u) => fetchTweetByOEmbed(u)));
  return results;
}

async function searchDuckDuckGoForTweets(
  keyword: string,
  limit: number,
): Promise<string[]> {
  // DuckDuckGo は OR 演算子も理解する。両方の site: を OR で投げる。
  const query = `${keyword} (site:twitter.com OR site:x.com)`;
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

  // DuckDuckGo は uddg= 経由でリダイレクトURLを返すので、
  // それを decode してからツイートURLパターンに合致するものを拾う
  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const m of html.matchAll(/uddg=([^&"]+)/g)) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(m[1]);
    } catch {
      continue;
    }
    // ツイートパターンに合致する URL のみ
    const tweetMatch = decoded.match(/https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[A-Za-z0-9_]+\/status(?:es)?\/\d{6,24}/);
    if (!tweetMatch) continue;
    const cleanUrl = tweetMatch[0];
    if (seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    candidates.push(cleanUrl);
    if (candidates.length >= limit) break;
  }

  // 直接マッチも追加（フォールバック）
  if (candidates.length < limit) {
    for (const m of html.matchAll(TWEET_URL_RE)) {
      if (candidates.length >= limit) break;
      const url = m[0];
      if (seen.has(url)) continue;
      seen.add(url);
      candidates.push(url);
    }
  }
  return candidates;
}

/**
 * X oEmbed API でツイート本文を取得する。
 * publish.twitter.com/oembed?url=... → JSON { html, author_name, author_url, ... }
 *
 * html フィールドには `<blockquote>` 内に本文がプレーンテキストで入っている。
 */
async function fetchTweetByOEmbed(tweetUrl: string): Promise<TweetEntry> {
  const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(tweetUrl)}&dnt=true&omit_script=true`;

  const meta = parseTweetUrl(tweetUrl);
  const baseEntry: TweetEntry = {
    url: tweetUrl,
    authorHandle: meta?.handle,
    source: "failed",
  };

  try {
    const res = await fetch(oembedUrl, {
      headers: { "user-agent": UA, accept: "application/json" },
    });
    if (!res.ok) {
      return { ...baseEntry, error: `http_${res.status}` };
    }
    const json = (await res.json()) as {
      html?: string;
      author_name?: string;
      author_url?: string;
    };

    if (!json.html) {
      return { ...baseEntry, error: "no_html_in_oembed" };
    }

    const text = extractTextFromOEmbedHtml(json.html);
    return {
      ...baseEntry,
      authorName: json.author_name,
      text,
      source: "oembed",
    };
  } catch (e) {
    return { ...baseEntry, error: (e as Error).message };
  }
}

function parseTweetUrl(url: string): { handle: string; id: string } | null {
  const m = url.match(/(?:twitter|x)\.com\/([A-Za-z0-9_]+)\/status(?:es)?\/(\d{6,24})/i);
  if (!m) return null;
  return { handle: m[1], id: m[2] };
}

/**
 * oEmbed の HTML から本文テキストを抽出する。
 * 例: <blockquote>...<p lang="ja">本文ここに</p>&mdash; 名前 (@handle) <a>...</a></blockquote>
 */
function extractTextFromOEmbedHtml(html: string): string {
  // <p ...>...</p> の中身を抜く
  const pMatch = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/);
  if (!pMatch) return "";
  let text = pMatch[1];
  // <br>, <a>...</a> 等を除去（リンクテキストは残す）
  text = text.replace(/<a[^>]*>([\s\S]*?)<\/a>/g, "$1");
  text = text.replace(/<br\s*\/?>/g, "\n");
  text = text.replace(/<[^>]+>/g, "");
  // HTML エンティティ
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—");
  return text.trim();
}
