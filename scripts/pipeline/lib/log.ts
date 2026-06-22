/**
 * 実行ログ。
 *
 * - JSONL 1行 = 1イベント、`automation/runs/<runId>/log.jsonl` に追記
 * - 同時に整形した1行を stdout に出して進捗を見えるようにする
 * - パイプラインのどのフェーズで何が起きたかを後から再構成できる粒度
 */

import * as fs from "node:fs";
import * as path from "node:path";

import type { RunContext } from "./types";

export type LogLevel = "info" | "warn" | "error" | "debug";

export type LogEvent = {
  ts: string;
  runId: string;
  level: LogLevel;
  phase?: string;
  msg: string;
  data?: Record<string, unknown>;
};

const ICON: Record<LogLevel, string> = {
  info: "ℹ️ ",
  warn: "⚠️ ",
  error: "❌",
  debug: "🐞",
};

export class RunLogger {
  private readonly logPath: string;

  constructor(private readonly ctx: RunContext) {
    fs.mkdirSync(ctx.runDir, { recursive: true });
    this.logPath = path.join(ctx.runDir, "log.jsonl");
  }

  log(level: LogLevel, msg: string, opts: { phase?: string; data?: Record<string, unknown> } = {}) {
    const ev: LogEvent = {
      ts: new Date().toISOString(),
      runId: this.ctx.runId,
      level,
      phase: opts.phase,
      msg,
      data: opts.data,
    };
    fs.appendFileSync(this.logPath, JSON.stringify(ev) + "\n", "utf-8");

    const tag = ev.phase ? `[${ev.phase}] ` : "";
    const tail = ev.data ? ` ${truncate(JSON.stringify(ev.data), 200)}` : "";
    // stderr はパイプライン専用に使い、stdout はパイプライン結果（最終 PublishResult JSON 等）のために残す
    process.stderr.write(`${ICON[level]} ${tag}${msg}${tail}\n`);
  }

  info(msg: string, opts?: { phase?: string; data?: Record<string, unknown> }) {
    this.log("info", msg, opts);
  }
  warn(msg: string, opts?: { phase?: string; data?: Record<string, unknown> }) {
    this.log("warn", msg, opts);
  }
  error(msg: string, opts?: { phase?: string; data?: Record<string, unknown> }) {
    this.log("error", msg, opts);
  }
  debug(msg: string, opts?: { phase?: string; data?: Record<string, unknown> }) {
    if (process.env.PIPELINE_DEBUG === "1") this.log("debug", msg, opts);
  }
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

/**
 * Phase 出力 JSON を `automation/runs/<runId>/phase-<N>.json` に保存する。
 * Phase 単発再実行時の入力にもなる。
 */
export function persistPhaseOutput<T>(ctx: RunContext, phase: number, payload: T): string {
  const file = path.join(ctx.runDir, `phase-${phase}.json`);
  fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf-8");
  return file;
}

export function loadPhaseOutput<T>(ctx: RunContext, phase: number): T | null {
  const file = path.join(ctx.runDir, `phase-${phase}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
}
