/**
 * Phase 1: KW 選定（Ahrefs 無し代替版）。
 *
 * 優先順:
 *   1. CLI から `--keyword` が渡されていればそれを採用
 *   2. scripts/keywords.csv の中で、対応する MDX ファイルがまだ無い行を一番上から取得
 *   3. すべて作成済み → Claude に既存14記事 + seo-strategy.md を渡して
 *      次に書くべき記事を1本提案させる（CV 距離・既存カバレッジを考慮）
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { createReadStream } from "node:fs";
import csv from "csv-parser";

import { ALL_CATEGORIES, type ArticleCategory } from "../../../lib/mdx";
import { complete, extractJson, loadArticleToneRules } from "../lib/llm";
import { persistPhaseOutput, RunLogger } from "../lib/log";
import type { KeywordPlan, RunContext } from "../lib/types";

const PHASE_TAG = "phase-1";

type CsvRow = {
  keyword: string;
  intent: string;
  category: string;
  target_chars: string;
  slug: string;
};

export type Phase1Args = {
  /** CLI からの直接指定 */
  userKeyword?: string;
  userCategory?: ArticleCategory;
  userSlug?: string;
};

export async function runPhase1(
  ctx: RunContext,
  args: Phase1Args,
  logger: RunLogger,
): Promise<KeywordPlan> {
  // --- 1) CLI 指定優先 ---
  if (args.userKeyword) {
    const plan: KeywordPlan = {
      keyword: args.userKeyword,
      intent: "user_specified",
      category: args.userCategory ?? "basic",
      targetChars: 6000,
      slug: args.userSlug ?? slugify(args.userKeyword),
      source: "user-arg",
    };
    logger.info(`KW を CLI 引数から採用: ${plan.keyword}`, { phase: PHASE_TAG });
    persistPhaseOutput(ctx, 1, plan);
    return plan;
  }

  // --- 2) keywords.csv の未着手行 ---
  const csvPath = path.join(ctx.rootDir, "scripts", "keywords.csv");
  const rows = await readCsv(csvPath);
  for (const row of rows) {
    if (!isValidCategory(row.category)) continue;
    const mdxPath = path.join(
      ctx.rootDir,
      "content",
      "articles",
      row.category,
      `${row.slug}.mdx`,
    );
    if (await fileExists(mdxPath)) continue;
    const plan: KeywordPlan = {
      keyword: row.keyword,
      intent: row.intent || "unspecified",
      category: row.category,
      targetChars: Number.parseInt(row.target_chars, 10) || 6000,
      slug: row.slug,
      source: "csv-pending",
    };
    logger.info(`CSV から未着手 KW を取得: ${plan.keyword}`, {
      phase: PHASE_TAG,
      data: { slug: plan.slug, category: plan.category },
    });
    persistPhaseOutput(ctx, 1, plan);
    return plan;
  }

  // --- 3) Claude に提案させる ---
  logger.info("CSV に未着手 KW なし → Claude に新規提案を依頼", { phase: PHASE_TAG });
  const plan = await proposeNewKeyword(ctx, logger);
  persistPhaseOutput(ctx, 1, plan);
  return plan;
}

/* ==========================================================================
   Claude 提案
   ========================================================================== */

async function proposeNewKeyword(
  ctx: RunContext,
  logger: RunLogger,
): Promise<KeywordPlan> {
  const tone = await loadArticleToneRules(ctx.rootDir);
  const strategyPath = path.join(ctx.rootDir, "docs", "seo-strategy.md");
  const strategy = await fs.readFile(strategyPath, "utf-8");

  const existing = await listExistingArticles(ctx.rootDir);

  const system =
    `あなたは原状回復ナビ（オフィス原状回復・B工事の比較メディア）のSEO編集長です。\n` +
    `次に書くべき記事を1本だけ提案してください。\n\n` +
    `# 執筆ルール\n${tone}\n\n# SEO 戦略\n${strategy}`;

  const user = `現在公開済みの記事一覧:\n${existing.map((a) => `- ${a.category}/${a.slug}`).join("\n")}\n\n` +
    `次の制約を満たす記事キーワードを1本だけ提案してください。\n` +
    `- まだ存在しないスラッグであること\n` +
    `- カテゴリは ${ALL_CATEGORIES.join(" / ")} のいずれか\n` +
    `- CV 距離が「準顕在」または「顕在」（情報収集系のみは避ける）\n` +
    `- seo-strategy.md §9-2 / §9-3 のアクション一覧から、まだ未着手のテーマを優先\n\n` +
    `次の JSON だけを出力してください（説明文不要）:\n` +
    `{"keyword":"...","intent":"...","category":"...","slug":"...","targetChars":6000,"reason":"..."}`;

  const { text } = await complete(system, user, { maxTokens: 2000, cacheSystem: true, effort: "low" });
  const obj = extractJson<{
    keyword: string;
    intent: string;
    category: string;
    slug: string;
    targetChars: number;
    reason: string;
  }>(text);

  if (!isValidCategory(obj.category)) {
    throw new Error(`Claude が返した category "${obj.category}" が無効`);
  }

  // 既存記事との衝突チェック（既存ファイルの破壊的上書きを防ぐ）
  const existingSlugs = new Set(existing.map((a) => a.slug));
  if (existingSlugs.has(obj.slug)) {
    throw new Error(
      `Claude 提案の slug "${obj.slug}" は既存記事と衝突します。再実行するか --keyword で別の slug を指定してください。`,
    );
  }

  logger.info(`Claude 提案: ${obj.keyword} (${obj.category}/${obj.slug})`, {
    phase: PHASE_TAG,
    data: { reason: obj.reason },
  });

  return {
    keyword: obj.keyword,
    intent: obj.intent,
    category: obj.category,
    slug: obj.slug,
    targetChars: obj.targetChars || 6000,
    source: "claude-suggest",
    note: obj.reason,
  };
}

/* ==========================================================================
   ユーティリティ
   ========================================================================== */

async function readCsv(file: string): Promise<CsvRow[]> {
  return new Promise((resolve, reject) => {
    const rows: CsvRow[] = [];
    createReadStream(file)
      .pipe(csv())
      .on("data", (row: CsvRow) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.stat(p);
    return true;
  } catch {
    return false;
  }
}

function isValidCategory(s: string): s is ArticleCategory {
  return (ALL_CATEGORIES as readonly string[]).includes(s);
}

async function listExistingArticles(rootDir: string): Promise<Array<{ category: string; slug: string }>> {
  const root = path.join(rootDir, "content", "articles");
  const out: Array<{ category: string; slug: string }> = [];
  for (const cat of ALL_CATEGORIES) {
    const dir = path.join(root, cat);
    let files: string[];
    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const f of files) {
      if (f.endsWith(".mdx")) out.push({ category: cat, slug: f.replace(/\.mdx$/, "") });
    }
  }
  return out;
}

function slugify(keyword: string): string {
  return keyword
    .toLowerCase()
    .replace(/[^\w　-鿿]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
