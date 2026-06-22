/**
 * LLM プロバイダ抽象化レイヤー。
 *
 * 既定は **Gemini API（無料枠）**。月60本 (= 2/日) の運用なら無料枠の
 * 1〜2割しか使わないので、追加コストは原則発生しない。
 *
 * Provider 切替:
 *   PIPELINE_PROVIDER=gemini     # 既定（無料）
 *   PIPELINE_PROVIDER=anthropic  # Claude Opus 4.7（有料、高品質）
 *
 * モデル選択:
 *   - low    : 軽い JSON 生成（KW 提案、採点）
 *   - medium : 中程度（構成案）
 *   - high   : 本文執筆（thinking ON で品質を稼ぐ）
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

export type Provider = "gemini" | "anthropic";
export type Effort = "low" | "medium" | "high";

const PROVIDER_ENV = (process.env.PIPELINE_PROVIDER ?? "gemini") as Provider;

/**
 * effort → 各 provider のモデル名マップ。
 *
 * Gemini モデル選択（2026 時点の無料枠）:
 *   - gemini-2.5-flash-lite  : 軽量・高速、採点や JSON 生成向き
 *   - gemini-2.5-flash       : 中程度、thinking 対応
 *   - gemini-2.5-flash       : high effort で thinking ON にして本文執筆に使う
 *
 * Anthropic モデル（参考、有料）:
 *   - claude-haiku-4-5       : 軽量
 *   - claude-opus-4-7        : 高品質（既存 generate-articles.ts で実績）
 */
const MODEL_MAP: Record<Provider, Record<Effort, string>> = {
  gemini: {
    low: "gemini-2.5-flash-lite",
    medium: "gemini-2.5-flash",
    high: "gemini-2.5-flash",
  },
  anthropic: {
    low: "claude-haiku-4-5",
    medium: "claude-opus-4-7",
    high: "claude-opus-4-7",
  },
};

/* ==========================================================================
   クライアント（メモ化）
   ========================================================================== */

let cachedAnthropic: Anthropic | null = null;
let cachedGemini: GoogleGenAI | null = null;
let cachedToneRules: string | null = null;

function getAnthropic(): Anthropic {
  if (cachedAnthropic) return cachedAnthropic;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY が未設定です。Gemini を使う場合は PIPELINE_PROVIDER=gemini と GEMINI_API_KEY を設定してください。",
    );
  }
  cachedAnthropic = new Anthropic({ apiKey });
  return cachedAnthropic;
}

function getGemini(): GoogleGenAI {
  if (cachedGemini) return cachedGemini;
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY が未設定です。https://aistudio.google.com/apikey から無料で取得して .env.local に設定してください。",
    );
  }
  cachedGemini = new GoogleGenAI({ apiKey });
  return cachedGemini;
}

/* ==========================================================================
   article-tone.md ローダ（プロバイダ非依存）
   ========================================================================== */

export async function loadArticleToneRules(rootDir: string): Promise<string> {
  if (cachedToneRules !== null) return cachedToneRules;
  const rulesPath = path.join(rootDir, ".cursor", "rules", "article-tone.md");
  const raw = await fs.readFile(rulesPath, "utf-8");
  cachedToneRules = raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();
  return cachedToneRules;
}

/* ==========================================================================
   complete() — プロバイダを意識しない統一 API
   ========================================================================== */

export type CompleteOptions = {
  /** 上書き Provider。未指定なら PIPELINE_PROVIDER に従う */
  provider?: Provider;
  /** 上書きモデル。指定があれば effort より優先 */
  model?: string;
  /** デフォルト: 8000 */
  maxTokens?: number;
  /** thinking を有効化（high で自動 ON） */
  thinking?: boolean;
  /** タスクの重さ。モデル選定とパラメータに反映される */
  effort?: Effort;
  /** プロンプトキャッシュ（Anthropic のみ。Gemini は実装上 implicit cache） */
  cacheSystem?: boolean;
};

export type CompleteResult = {
  text: string;
  inputTokens: number;
  outputTokens: number;
  /** どの provider × model で実行されたか（ログ用） */
  provider: Provider;
  model: string;
};

export async function complete(
  system: string,
  user: string,
  opts: CompleteOptions = {},
): Promise<CompleteResult> {
  const provider = opts.provider ?? PROVIDER_ENV;
  if (provider === "gemini") return completeGemini(system, user, opts);
  return completeAnthropic(system, user, opts);
}

/* ==========================================================================
   Gemini 実装
   ========================================================================== */

async function completeGemini(
  system: string,
  user: string,
  opts: CompleteOptions,
): Promise<CompleteResult> {
  const ai = getGemini();
  const effort = opts.effort ?? "medium";
  const model = opts.model ?? MODEL_MAP.gemini[effort];
  const wantThinking = opts.thinking ?? effort === "high";

  // Gemini config（型定義を緩めるため any 経由）
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const config: any = {
    systemInstruction: system,
    maxOutputTokens: opts.maxTokens ?? 8000,
  };

  // thinking は 2.5 系のみ有効
  if (wantThinking && model.startsWith("gemini-2.5")) {
    config.thinkingConfig = { thinkingBudget: -1 }; // -1 = adaptive (model decides)
  } else if (model.startsWith("gemini-2.5")) {
    // 採点など軽いタスクでは thinking を無効化して RPD を節約
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: user }] }],
    config,
  });

  const text = (response.text ?? "").trim();
  const usage = response.usageMetadata ?? {};

  return {
    text,
    inputTokens: usage.promptTokenCount ?? 0,
    outputTokens: usage.candidatesTokenCount ?? 0,
    provider: "gemini",
    model,
  };
}

/* ==========================================================================
   Anthropic 実装（既存 claude.ts のロジックを移植）
   ========================================================================== */

async function completeAnthropic(
  system: string,
  user: string,
  opts: CompleteOptions,
): Promise<CompleteResult> {
  const client = getAnthropic();
  const effort = opts.effort ?? "medium";
  const model = opts.model ?? MODEL_MAP.anthropic[effort];
  const maxTokens = opts.maxTokens ?? 8000;

  const systemBlocks: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: system,
      ...(opts.cacheSystem ? { cache_control: { type: "ephemeral" } } : {}),
    },
  ];

  const params: Anthropic.MessageCreateParamsNonStreaming = {
    model,
    max_tokens: maxTokens,
    system: systemBlocks,
    messages: [{ role: "user", content: user }],
  };

  if (opts.thinking ?? effort === "high") {
    (params as unknown as { thinking: unknown }).thinking = { type: "adaptive" };
  }
  if (effort === "high") {
    (params as unknown as { output_config: { effort: string } }).output_config = { effort: "high" };
  }

  const message = await client.messages.create(params);

  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  return {
    text,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    provider: "anthropic",
    model,
  };
}

/* ==========================================================================
   ユーティリティ
   ========================================================================== */

/**
 * 「```json ... ```」フェンスや前置き付きの応答からJSONだけを抜き出してパースする。
 */
export function extractJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  const candidate = fenced ? fenced[1] : text;
  const objMatch = candidate.match(/[\{\[][\s\S]*[\}\]]/);
  if (!objMatch) {
    throw new Error(`JSON が見つかりません:\n${text.slice(0, 500)}`);
  }
  return JSON.parse(objMatch[0]) as T;
}

/**
 * 現在のデフォルト Provider を返す（ログ表示用）
 */
export function currentProvider(): Provider {
  return PROVIDER_ENV;
}
