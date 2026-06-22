/**
 * Phase 2: リサーチ。
 *
 * 一次情報を3系統から無料で集める:
 *   1. **Web SERP**（Google→DuckDuckGo フォールバック）+ 上位記事のH2/H3抽出
 *   2. **X (Twitter)**: DuckDuckGo の `site:twitter.com OR site:x.com` 検索 → oEmbed で本文取得
 *   3. **YouTube**: Data API v3 で関連動画10本検索 → yt-dlp で字幕全文取得
 *
 *   ＋ 国交省ガイドライン等の固定権威ソース
 *
 * いずれも **完全無料**。失敗した系統は空配列で返し、Phase 3 が利用可能な分だけ使う。
 */

import { persistPhaseOutput, RunLogger } from "../lib/log";
import { searchTweets } from "../lib/research-x";
import { searchYouTubeWithTranscripts } from "../lib/research-youtube";
import {
  extractHeadings,
  searchGoogleTopUrls,
} from "../lib/webfetch-serp";
import type {
  AuthoritySource,
  KeywordPlan,
  ResearchPack,
  RunContext,
  SerpEntry,
} from "../lib/types";

const PHASE_TAG = "phase-2";

/** 原状回復領域でほぼ常に効く固定権威ソース */
const FIXED_AUTHORITIES: AuthoritySource[] = [
  {
    url: "https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk3_000020.html",
    title: "原状回復をめぐるトラブルとガイドライン（国土交通省）",
    relevance: "原状回復の負担範囲・善管注意義務・経年劣化の標準解釈",
  },
  {
    url: "https://www.juutakulionpo.or.jp/",
    title: "（公財）住宅リフォーム・紛争処理支援センター",
    relevance: "民間紛争解決サポート・第三者相談窓口",
  },
];

export async function runPhase2(
  ctx: RunContext,
  plan: KeywordPlan,
  logger: RunLogger,
): Promise<ResearchPack> {
  // 3系統を並列実行（合計時間を短縮）
  const [serp, tweets, youtube] = await Promise.all([
    fetchSerp(plan.keyword, logger),
    fetchTweets(plan.keyword, logger),
    fetchYouTube(plan.keyword, logger),
  ]);

  const pack: ResearchPack = {
    keyword: plan.keyword,
    serp,
    authorities: FIXED_AUTHORITIES,
    primarySources: {
      twitter: tweets,
      youtube,
    },
  };

  persistPhaseOutput(ctx, 2, pack);
  logger.info(
    `Phase 2 完了（SERP ${serp.filter((s) => s.fetched).length}/${serp.length}、X ${tweets.length} 件、YouTube ${youtube.length} 本）`,
    { phase: PHASE_TAG },
  );
  return pack;
}

/* ==========================================================================
   1) Web SERP
   ========================================================================== */

async function fetchSerp(keyword: string, logger: RunLogger): Promise<SerpEntry[]> {
  logger.info(`SERP 検索開始: "${keyword}"`, { phase: PHASE_TAG });

  const urls = await searchGoogleTopUrls(keyword, { limit: 10 });
  logger.info(`SERP URL ${urls.length} 件取得`, { phase: PHASE_TAG });

  const serp: SerpEntry[] = [];
  for (const url of urls) {
    const entry = await extractHeadings(url);
    serp.push(entry);
    if (entry.fetched) {
      logger.info(`  ✓ ${url} (h2:${entry.h2s.length}, h3:${entry.h3s.length})`, {
        phase: PHASE_TAG,
      });
    } else {
      logger.warn(`  ✗ ${url} (${entry.error})`, { phase: PHASE_TAG });
    }
  }
  return serp;
}

/* ==========================================================================
   2) X (Twitter) via oEmbed
   ========================================================================== */

async function fetchTweets(keyword: string, logger: RunLogger) {
  logger.info(`X 検索開始（DuckDuckGo→oEmbed）: "${keyword}"`, { phase: PHASE_TAG });
  try {
    const tweets = await searchTweets(keyword, { limit: 8 });
    const ok = tweets.filter((t) => t.source === "oembed");
    logger.info(`X 取得: ${tweets.length} 件（うち本文取得成功 ${ok.length}）`, {
      phase: PHASE_TAG,
    });
    return tweets;
  } catch (e) {
    logger.warn(`X 取得失敗: ${(e as Error).message}`, { phase: PHASE_TAG });
    return [];
  }
}

/* ==========================================================================
   3) YouTube
   ========================================================================== */

async function fetchYouTube(keyword: string, logger: RunLogger) {
  if (!process.env.YOUTUBE_API_KEY) {
    logger.info(`YouTube スキップ（YOUTUBE_API_KEY 未設定）`, { phase: PHASE_TAG });
    return [];
  }
  logger.info(`YouTube 検索開始（Data API + yt-dlp）: "${keyword}"`, {
    phase: PHASE_TAG,
  });
  try {
    const videos = await searchYouTubeWithTranscripts(keyword, {
      limit: 5,
      transcriptLimit: 3,
    });
    const withTranscript = videos.filter((v) => v.transcript).length;
    logger.info(
      `YouTube 取得: ${videos.length} 本（うち字幕取得成功 ${withTranscript}）`,
      { phase: PHASE_TAG },
    );
    return videos;
  } catch (e) {
    logger.warn(`YouTube 取得失敗: ${(e as Error).message}`, { phase: PHASE_TAG });
    return [];
  }
}
