/**
 * パイプラインのメインエントリ。
 *
 * 使い方:
 *   tsx scripts/pipeline/run.ts                          # CSV未着手1本を全Phase通し
 *   tsx scripts/pipeline/run.ts --keyword "退去立会い"   # KW直接指定
 *   tsx scripts/pipeline/run.ts --phase 5 --run <runId>  # 特定Phaseだけ再実行
 *   tsx scripts/pipeline/run.ts --commit                 # Phase 6 でローカルコミット
 *   tsx scripts/pipeline/run.ts --commit --push          # Phase 6 で git push まで
 *   tsx scripts/pipeline/run.ts --dry-run                # 書き込みのみ、git ops は行わない
 *
 * フラグ詳細は parseArgs() を参照。
 */

import * as fs from "node:fs";
import * as path from "node:path";

import * as dotenv from "dotenv";

import { ALL_CATEGORIES, type ArticleCategory } from "../../lib/mdx";
import { currentProvider } from "./lib/llm";
import { loadPhaseOutput, persistPhaseOutput, RunLogger } from "./lib/log";
import type {
  KeywordPlan,
  Outline,
  PipelineOptions,
  PostPublishResult,
  PublishResult,
  QualityReport,
  ResearchPack,
  RunContext,
  WrittenArticle,
} from "./lib/types";

import { runPhase1 } from "./phases/01-keyword";
import { runPhase2 } from "./phases/02-research";
import { runPhase3 } from "./phases/03-outline";
import { runPhase4 } from "./phases/04-write";
import { runPhase5 } from "./phases/05-quality";
import { runPhase6 } from "./phases/06-publish";
import { runPhase7 } from "./phases/07-postpublish";

dotenv.config({ path: ".env.local" });

/* ==========================================================================
   CLI 解析
   ========================================================================== */

type Args = {
  keyword?: string;
  category?: ArticleCategory;
  slug?: string;
  /** 特定 phase のみ実行（1-7、省略時は1から7まで通し） */
  phase?: number;
  /** `--phase N` のときに使う既存 runId */
  runId?: string;
  dryRun: boolean;
  autoCommit: boolean;
  autoPush: boolean;
  qualityThreshold: number;
  maxQualityLoops: number;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {
    dryRun: false,
    autoCommit: process.env.PIPELINE_AUTO_COMMIT === "true",
    autoPush: process.env.PIPELINE_AUTO_PUSH === "true",
    qualityThreshold: Number(process.env.PIPELINE_QUALITY_THRESHOLD ?? "80"),
    maxQualityLoops: Number(process.env.PIPELINE_MAX_QUALITY_LOOPS ?? "3"),
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "--keyword":
        args.keyword = argv[++i];
        break;
      case "--category": {
        const v = argv[++i];
        if (!ALL_CATEGORIES.includes(v as ArticleCategory)) {
          throw new Error(`--category "${v}" が無効。${ALL_CATEGORIES.join(",")} のいずれか`);
        }
        args.category = v as ArticleCategory;
        break;
      }
      case "--slug":
        args.slug = argv[++i];
        break;
      case "--phase":
        args.phase = Number(argv[++i]);
        if (!Number.isInteger(args.phase) || args.phase < 1 || args.phase > 7) {
          throw new Error(`--phase は 1-7 の整数`);
        }
        break;
      case "--run":
        args.runId = argv[++i];
        break;
      case "--dry-run":
        args.dryRun = true;
        break;
      case "--commit":
        args.autoCommit = true;
        break;
      case "--push":
        args.autoPush = true;
        break;
      case "--threshold":
        args.qualityThreshold = Number(argv[++i]);
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
      default:
        if (a.startsWith("--")) throw new Error(`不明な引数: ${a}`);
    }
  }
  return args;
}

function printHelp(): void {
  process.stdout.write(`
SEOオウンドメディア 自動化パイプライン

USAGE:
  tsx scripts/pipeline/run.ts [options]

OPTIONS:
  --keyword <kw>         KW を直接指定（Phase 1 をスキップ）
  --category <cat>       カテゴリ指定（${ALL_CATEGORIES.join("/")}）
  --slug <slug>          スラッグ指定
  --phase <N>            特定 Phase のみ実行（1-7）。要 --run
  --run <runId>          --phase 指定時に使う既存 runId
  --dry-run              書き出しはするが git ops は一切行わない
  --commit               Phase 6 でローカルコミットまで実行
  --push                 Phase 6 で git push まで実行（--commit と併用）
  --threshold <N>        Phase 5 の合格点（デフォルト 95）
  --help, -h             このヘルプを表示

ENV:
  PIPELINE_PROVIDER                 LLM provider（gemini/anthropic、デフォルト gemini=無料）
  GEMINI_API_KEY                    必須（gemini provider 時、無料 https://aistudio.google.com/apikey ）
  ANTHROPIC_API_KEY                 必須（anthropic provider 時、有料）
  PIPELINE_SITE_URL                 公開URL（デフォルト https://genjo-navi.jp）
  PIPELINE_AUTO_COMMIT=true         --commit と同等
  PIPELINE_AUTO_PUSH=true           --push と同等
  PIPELINE_QUALITY_THRESHOLD=95     合格点
  PIPELINE_MAX_QUALITY_LOOPS=3      品質修正ループ最大回数
  GOOGLE_INDEXING_CREDENTIALS_PATH  Phase 7 用（任意、未設定なら no-op）
  GOOGLE_SHEETS_CREDENTIALS_PATH    Phase 7 用（任意、未設定なら JSONL fallback）
  PIPELINE_SHEET_ID                 Sheets ID（GOOGLE_SHEETS_CREDENTIALS_PATH と併用）
`);
}

/* ==========================================================================
   コンテキスト構築
   ========================================================================== */

function buildContext(args: Args): RunContext {
  const rootDir = process.cwd();
  const runId = args.runId ?? makeRunId();
  const runDir = path.join(rootDir, "automation", "runs", runId);
  fs.mkdirSync(runDir, { recursive: true });

  const options: PipelineOptions = {
    dryRun: args.dryRun,
    autoCommit: args.autoCommit && !args.dryRun,
    autoPush: args.autoPush && args.autoCommit && !args.dryRun,
    qualityThreshold: args.qualityThreshold,
    maxQualityLoops: args.maxQualityLoops,
    siteUrl: process.env.PIPELINE_SITE_URL ?? "https://genjo-navi.jp",
  };

  return {
    runId,
    startedAt: new Date().toISOString(),
    rootDir,
    runDir,
    options,
  };
}

function makeRunId(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${rand}`;
}

/* ==========================================================================
   メインフロー
   ========================================================================== */

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.phase && !args.runId) {
    throw new Error("--phase 指定時は --run <runId> も必須");
  }

  const ctx = buildContext(args);
  const logger = new RunLogger(ctx);

  // Provider に応じた鍵チェック
  const provider = currentProvider();
  if (provider === "gemini" && !process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    logger.error(
      "GEMINI_API_KEY が未設定。https://aistudio.google.com/apikey で無料取得して .env.local に設定してください。",
    );
    process.exit(1);
  }
  if (provider === "anthropic" && !process.env.ANTHROPIC_API_KEY) {
    logger.error("ANTHROPIC_API_KEY が未設定。.env.local または環境変数で指定してください。");
    process.exit(1);
  }

  logger.info(`Pipeline 開始 runId=${ctx.runId} (provider=${provider})`, {
    data: {
      provider,
      dryRun: ctx.options.dryRun,
      autoCommit: ctx.options.autoCommit,
      autoPush: ctx.options.autoPush,
      threshold: ctx.options.qualityThreshold,
    },
  });

  const startPhase = args.phase ?? 1;
  const endPhase = args.phase ?? 7;

  // 各 Phase の出力を保持。再開時は loadPhaseOutput でリストア。
  let plan: KeywordPlan | null = null;
  let research: ResearchPack | null = null;
  let outline: Outline | null = null;
  let written: WrittenArticle | null = null;
  let quality: QualityReport | null = null;
  let publish: PublishResult | null = null;

  // 再開時: 既存出力をロード
  if (args.phase) {
    plan = loadPhaseOutput<KeywordPlan>(ctx, 1);
    research = loadPhaseOutput<ResearchPack>(ctx, 2);
    outline = loadPhaseOutput<Outline>(ctx, 3);
    written = loadPhaseOutput<WrittenArticle>(ctx, 4);
    quality = loadPhaseOutput<QualityReport>(ctx, 5);
    publish = loadPhaseOutput<PublishResult>(ctx, 6);
  }

  try {
    // Phase 1
    if (startPhase <= 1 && endPhase >= 1) {
      plan = await runPhase1(
        ctx,
        { userKeyword: args.keyword, userCategory: args.category, userSlug: args.slug },
        logger,
      );
    }

    // Phase 2 (depends on plan)
    if (startPhase <= 2 && endPhase >= 2) {
      if (!plan) throw new Error("Phase 2 開始時に plan(=Phase 1出力) が無い。--phase 2 単発時は --run の中に phase-1.json があるか確認してください。");
      research = await runPhase2(ctx, plan, logger);
    }

    // Phase 3
    if (startPhase <= 3 && endPhase >= 3) {
      if (!plan || !research) throw new Error("Phase 3 開始時に plan/research が無い");
      outline = await runPhase3(ctx, plan, research, logger);
    }

    // Phase 4
    if (startPhase <= 4 && endPhase >= 4) {
      if (!plan || !outline || !research) throw new Error("Phase 4 開始時に plan/outline/research が無い");
      written = await runPhase4(ctx, plan, outline, research, logger);
    }

    // Phase 5
    if (startPhase <= 5 && endPhase >= 5) {
      if (!plan || !written) throw new Error("Phase 5 開始時に plan/written が無い");
      quality = await runPhase5(ctx, plan, written, logger);
    }

    // Phase 6
    if (startPhase <= 6 && endPhase >= 6) {
      if (!plan || !written || !quality) throw new Error("Phase 6 開始時に plan/written/quality が無い");
      publish = await runPhase6(ctx, plan, written, quality, logger);
    }

    // Phase 7
    let postPublish: PostPublishResult | null = null;
    if (startPhase <= 7 && endPhase >= 7) {
      if (!plan || !written || !quality || !publish) throw new Error("Phase 7 開始時に必要なPhase出力が無い");
      postPublish = await runPhase7(ctx, plan, written, quality, publish, logger);
    }

    // 最終サマリ（Phase 単発時は実行されたぶんだけ含める）
    const summary: Record<string, unknown> = {
      runId: ctx.runId,
      provider: currentProvider(),
      ranPhases: { from: startPhase, to: endPhase },
    };
    if (plan) Object.assign(summary, { keyword: plan.keyword, slug: plan.slug, category: plan.category });
    if (written) Object.assign(summary, { bodyChars: written.bodyChars });
    if (quality) Object.assign(summary, { qualityScore: quality.total, qualityPassed: quality.passes });
    if (publish) {
      Object.assign(summary, {
        published: {
          staged: publish.staged,
          committed: publish.committed,
          pushed: publish.pushed,
          commitSha: publish.commitSha,
          url: publish.publicUrl,
        },
      });
    }
    if (postPublish) Object.assign(summary, { postPublish });

    persistPhaseOutput(ctx, 99 as unknown as number, summary);
    process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    logger.info(`Pipeline 完了 runId=${ctx.runId}`);
  } catch (e) {
    logger.error(`Pipeline 失敗: ${(e as Error).message}`, { data: { stack: (e as Error).stack } });
    process.exit(1);
  }
}

main().catch((e) => {
  process.stderr.write(`fatal: ${(e as Error).message}\n${(e as Error).stack}\n`);
  process.exit(1);
});
