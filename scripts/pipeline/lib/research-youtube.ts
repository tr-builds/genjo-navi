/**
 * YouTube の一次情報を無料で取りに行く。
 *
 * 戦略:
 *   1. YouTube Data API v3 search.list でKW関連動画を10本取得（無料、quota 100）
 *   2. videos.list で再生数取得（quota 1）
 *   3. yt-dlp（pip）で自動字幕（日本語）を取得 → VTTテキストをプレーン化
 *
 * 必須:
 *   - 環境変数 YOUTUBE_API_KEY（https://console.cloud.google.com → YouTube Data API v3）
 *   - yt-dlp が PATH にあること（`pip install yt-dlp` または `brew install yt-dlp`）
 *
 * いずれも欠けていたら no-op（空配列）で次工程に進む。
 */

import { execFile } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";

import type { YouTubeEntry } from "./types";

const execFileAsync = promisify(execFile);

export async function searchYouTubeWithTranscripts(
  keyword: string,
  opts: { limit?: number; transcriptLimit?: number; tmpRoot?: string } = {},
): Promise<YouTubeEntry[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return [];
  }

  const limit = opts.limit ?? 5;
  const transcriptLimit = opts.transcriptLimit ?? 3;

  // (1) search.list
  const videoIds = await searchVideoIds(keyword, apiKey, limit);
  if (videoIds.length === 0) return [];

  // (2) videos.list でメタ情報取得（タイトル・チャンネル・再生数）
  const metas = await fetchVideoMetadata(videoIds, apiKey);

  // (3) 字幕取得（上位 transcriptLimit 本のみ。yt-dlp が時間かかるため）
  const tmpRoot = opts.tmpRoot ?? path.join(os.tmpdir(), "ytdlp-transcripts");
  await fs.mkdir(tmpRoot, { recursive: true });

  const results: YouTubeEntry[] = [];
  for (let i = 0; i < metas.length; i++) {
    const m = metas[i];
    const entry: YouTubeEntry = {
      videoId: m.videoId,
      url: `https://www.youtube.com/watch?v=${m.videoId}`,
      title: m.title,
      channelTitle: m.channelTitle,
      publishedAt: m.publishedAt,
      viewCount: m.viewCount,
    };

    if (i < transcriptLimit) {
      const transcript = await fetchTranscript(m.videoId, tmpRoot);
      if (transcript.text) {
        entry.transcript = transcript.text;
      } else {
        entry.transcriptError = transcript.error;
      }
    }

    results.push(entry);
  }

  return results;
}

/* ==========================================================================
   YouTube Data API v3 呼び出し
   ========================================================================== */

async function searchVideoIds(
  keyword: string,
  apiKey: string,
  limit: number,
): Promise<string[]> {
  const params = new URLSearchParams({
    key: apiKey,
    q: keyword,
    type: "video",
    part: "id",
    maxResults: String(Math.min(limit, 25)),
    regionCode: "JP",
    relevanceLanguage: "ja",
    videoEmbeddable: "true",
    safeSearch: "none",
  });
  const url = `https://www.googleapis.com/youtube/v3/search?${params.toString()}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      items?: Array<{ id: { videoId?: string } }>;
    };
    return (json.items ?? [])
      .map((i) => i.id.videoId)
      .filter((id): id is string => Boolean(id));
  } catch {
    return [];
  }
}

type VideoMetadata = {
  videoId: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  viewCount: number;
};

async function fetchVideoMetadata(
  videoIds: string[],
  apiKey: string,
): Promise<VideoMetadata[]> {
  if (videoIds.length === 0) return [];
  const params = new URLSearchParams({
    key: apiKey,
    part: "snippet,statistics",
    id: videoIds.join(","),
  });
  const url = `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      items?: Array<{
        id: string;
        snippet?: { title?: string; channelTitle?: string; publishedAt?: string };
        statistics?: { viewCount?: string };
      }>;
    };
    return (json.items ?? []).map((v) => ({
      videoId: v.id,
      title: v.snippet?.title ?? "",
      channelTitle: v.snippet?.channelTitle ?? "",
      publishedAt: v.snippet?.publishedAt ?? "",
      viewCount: Number(v.statistics?.viewCount ?? "0"),
    }));
  } catch {
    return [];
  }
}

/* ==========================================================================
   yt-dlp 経由の字幕取得
   ========================================================================== */

async function fetchTranscript(
  videoId: string,
  tmpDir: string,
): Promise<{ text?: string; error?: string }> {
  const ytdlpBin = process.env.YTDLP_BIN ?? "yt-dlp";
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const outPattern = path.join(tmpDir, `${videoId}.%(ext)s`);

  try {
    await execFileAsync(
      ytdlpBin,
      [
        "--skip-download",
        "--write-auto-sub",
        "--sub-lang",
        "ja",
        "--sub-format",
        "vtt",
        "-o",
        outPattern,
        url,
      ],
      { timeout: 90_000 },
    );
  } catch (e) {
    return { error: `ytdlp_failed:${(e as Error).message.slice(0, 100)}` };
  }

  // 取得した VTT を探す（拡張子は .ja.vtt や .ja-XX.vtt 等のバリエーションあり）
  let vttFile: string | null = null;
  try {
    const files = await fs.readdir(tmpDir);
    vttFile =
      files.find((f) => f.startsWith(videoId) && f.endsWith(".vtt")) ?? null;
  } catch {
    /* skip */
  }
  if (!vttFile) return { error: "no_vtt_file" };

  const vttPath = path.join(tmpDir, vttFile);
  try {
    const raw = await fs.readFile(vttPath, "utf-8");
    const text = vttToPlainText(raw);
    // tmpファイル削除
    await fs.unlink(vttPath).catch(() => {
      /* ignore */
    });
    return { text };
  } catch (e) {
    return { error: `read_vtt_failed:${(e as Error).message}` };
  }
}

/**
 * VTT (WebVTT) からプレーンテキストを抽出する。
 * - WEBVTT ヘッダ行・空行・タイムスタンプ行を除去
 * - 同じ行が連続する場合は重複排除（自動字幕の典型パターン）
 * - <c>, <v> 等のインラインタグを除去
 */
function vttToPlainText(vtt: string): string {
  const lines = vtt.split(/\r?\n/);
  const out: string[] = [];
  let lastLine = "";

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line === "WEBVTT") continue;
    if (line.startsWith("Kind:") || line.startsWith("Language:")) continue;
    if (/^\d+:\d{2}:\d{2}\.\d{3}\s*-->/.test(line)) continue; // タイムスタンプ
    if (/^\d+$/.test(line)) continue; // キュー番号
    // インラインタグ除去
    const cleaned = line.replace(/<[^>]+>/g, "").trim();
    if (!cleaned) continue;
    if (cleaned === lastLine) continue;
    out.push(cleaned);
    lastLine = cleaned;
  }
  return out.join("\n");
}
