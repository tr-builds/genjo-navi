/**
 * Phase 7: 公開後処理。
 *
 * 1. Google Indexing API で URL を更新通知
 * 2. Google Sheets「記事作成ログ」に行追加
 * 3. automation/kpi-feedback.md に成功エントリを追記
 *
 * Sheets/Indexing は鍵未配置なら no-op で OK 扱い、フォールバック JSONL に記録。
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { notifyIndexing } from "../lib/google-indexing";
import { appendArticleLog } from "../lib/google-sheets";
import { persistPhaseOutput, RunLogger } from "../lib/log";
import type {
  KeywordPlan,
  PostPublishResult,
  PublishResult,
  QualityReport,
  RunContext,
  WrittenArticle,
} from "../lib/types";

const PHASE_TAG = "phase-7";

export async function runPhase7(
  ctx: RunContext,
  plan: KeywordPlan,
  written: WrittenArticle,
  quality: QualityReport,
  publish: PublishResult,
  logger: RunLogger,
): Promise<PostPublishResult> {
  // Indexing API（push されていない場合は意味がないのでスキップ）
  let indexingApi: { ok: boolean; reason?: string };
  if (!publish.pushed) {
    indexingApi = { ok: false, reason: "not_pushed_to_remote" };
    logger.info(`Indexing API スキップ（git push 未実行）`, { phase: PHASE_TAG });
  } else {
    indexingApi = await notifyIndexing({
      rootDir: ctx.rootDir,
      url: publish.publicUrl,
    });
    if (indexingApi.ok) {
      logger.info(`✅ Indexing API 通知済み: ${publish.publicUrl}`, { phase: PHASE_TAG });
    } else {
      logger.warn(`Indexing API: ${indexingApi.reason}`, { phase: PHASE_TAG });
    }
  }

  // Sheets ログ
  const articleNo = await countExistingArticles(ctx.rootDir);
  const sheetsApi = await appendArticleLog({
    rootDir: ctx.rootDir,
    runDir: ctx.runDir,
    row: {
      articleNo,
      date: new Date().toISOString().slice(0, 10),
      keyword: plan.keyword,
      title: extractTitleFromMdx(await fs.readFile(written.mdxPath, "utf-8")),
      url: publish.publicUrl,
      category: plan.category,
      qualityScore: quality.total,
      status: publish.pushed
        ? "公開済み"
        : publish.committed
          ? "コミット済み"
          : "draft",
      commitSha: publish.commitSha,
    },
  });
  if (sheetsApi.ok) {
    logger.info(`✅ Sheets「記事作成ログ」更新済み`, { phase: PHASE_TAG });
  } else {
    logger.warn(`Sheets: ${sheetsApi.reason}`, { phase: PHASE_TAG });
  }

  // KPI フィードバック追記
  const kpiFeedbackUpdated = await appendKpiFeedback(ctx, plan, written, quality, publish);
  if (kpiFeedbackUpdated) {
    logger.info(`✅ kpi-feedback.md 更新済み`, { phase: PHASE_TAG });
  }

  const result: PostPublishResult = {
    indexingApi,
    sheetsApi: { ok: sheetsApi.ok, reason: sheetsApi.reason },
    kpiFeedbackUpdated,
  };
  persistPhaseOutput(ctx, 7, result);
  return result;
}

/* ==========================================================================
   ヘルパ
   ========================================================================== */

async function countExistingArticles(rootDir: string): Promise<number> {
  const root = path.join(rootDir, "content", "articles");
  let count = 0;
  let cats: string[];
  try {
    cats = await fs.readdir(root);
  } catch {
    return 0;
  }
  for (const cat of cats) {
    let files: string[];
    try {
      files = await fs.readdir(path.join(root, cat));
    } catch {
      continue;
    }
    for (const f of files) {
      if (f.endsWith(".mdx")) count++;
    }
  }
  return count;
}

function extractTitleFromMdx(mdx: string): string {
  const m = mdx.match(/^title:\s*"?([^"\n]+)"?/m);
  return m ? m[1].trim() : "";
}

async function appendKpiFeedback(
  ctx: RunContext,
  plan: KeywordPlan,
  written: WrittenArticle,
  quality: QualityReport,
  publish: PublishResult,
): Promise<boolean> {
  const file = path.join(ctx.rootDir, "automation", "kpi-feedback.md");
  await fs.mkdir(path.dirname(file), { recursive: true });

  let existing = "";
  try {
    existing = await fs.readFile(file, "utf-8");
  } catch {
    existing = "# KPI フィードバック（自動更新）\n\nパイプラインが各実行で「成功した条件」と「未達だった条件」を蓄積します。\n翌朝のパイプラインが冒頭でこのファイルを読み込み、品質改善に活用します。\n\n";
  }

  const date = new Date().toISOString().slice(0, 10);
  const status = quality.passes ? "✅ 合格" : "⚠ 未達（手動レビュー要）";
  const entry = `\n## ${date} runId=${ctx.runId}\n\n` +
    `- 記事: \`${plan.category}/${plan.slug}\` (${plan.keyword})\n` +
    `- 品質: ${quality.total}/100 ${status}（loops=${quality.loops}）\n` +
    `- 本文: ${written.bodyChars}字 / トーン修正: ${written.toneLoops}回\n` +
    `- 公開: ${publish.pushed ? "push済み" : publish.committed ? "ローカルコミット" : "stage のみ"}\n`;

  // 「未達だった項目」だけメモる
  const issues = quality.remainingIssues.slice(0, 5);
  const issuesBlock = issues.length > 0
    ? `- 残課題:\n${issues.map((i) => `  - ${i}`).join("\n")}\n`
    : "";

  await fs.writeFile(file, existing + entry + issuesBlock, "utf-8");
  return true;
}
