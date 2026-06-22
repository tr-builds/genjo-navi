/**
 * scripts/generate-articles.ts
 *
 * scripts/keywords.csv を読み、各行について Claude API で記事を生成して
 * content/articles/<category>/<slug>.mdx として保存する。
 *
 * - システムプロンプトに `.cursor/rules/article-tone.md` を読み込む（執筆ルール）
 * - 既存の出力ファイルがある行はスキップ（冪等性）
 * - プロンプトキャッシュで2回目以降の入力コストを大幅圧縮
 * - 1件ずつ順番に処理して進捗を表示、失敗行は最後にまとめて報告
 *
 * 環境変数:
 *   ANTHROPIC_API_KEY  - 必須（.env.local もしくはシェル環境変数）
 *
 * 使い方:
 *   npm run generate:articles
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import { createReadStream } from "node:fs";

import csv from "csv-parser";
import * as dotenv from "dotenv";
import matter from "gray-matter";
import Anthropic from "@anthropic-ai/sdk";

/* ========== 設定 ========== */

dotenv.config({ path: ".env.local" });

const PROJECT_ROOT = process.cwd();
const KEYWORDS_CSV = path.join(PROJECT_ROOT, "scripts", "keywords.csv");
const ARTICLES_ROOT = path.join(PROJECT_ROOT, "content", "articles");
const RULES_PATH = path.join(PROJECT_ROOT, ".cursor", "rules", "article-tone.md");

const VALID_CATEGORIES = [
  "basic",
  "cost",
  "reduce",
  "trouble",
  "contract",
  "case",
  "compare",
] as const;

const MODEL = "claude-opus-4-7";
const TODAY = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
const RECAPTCHA_ACTION = "article_generate";

/* ========== 型定義 ========== */

type Row = {
  keyword: string;
  intent: string;
  category: string;
  target_chars: string;
  slug: string;
};

type Result =
  | { ok: true; row: Row; outPath: string; chars: number; elapsedSec: number }
  | { ok: false; row: Row; reason: string };

/* ========== ユーティリティ ========== */

async function readCsv(file: string): Promise<Row[]> {
  return new Promise((resolve, reject) => {
    const rows: Row[] = [];
    createReadStream(file)
      .pipe(csv())
      .on("data", (row: Row) => rows.push(row))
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

async function loadRules(): Promise<string> {
  const raw = await fs.readFile(RULES_PATH, "utf-8");
  // Remove the YAML frontmatter so the model gets just the rule body
  return raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();
}

function buildSystemPrompt(rules: string): string {
  return `あなたは原状回復ナビ（オフィス原状回復・B工事の比較メディア）のプロライターです。
以下の社内ルールに完全準拠した記事を執筆してください。

# 社内執筆ルール

${rules}

---

# 出力フォーマット

完全な MDX ファイルを出力してください。前置き・後書きや「\`\`\`mdx」のようなフェンスは一切不要です。
1行目から「---」で始まる frontmatter を出力し、本文末尾までをそのまま .mdx として保存できる形で返してください。

frontmatter には次のフィールドを必ず含めること:
- title: 32文字以内、検索キーワードを含む
- description: 120文字以内
- slug: 引数で指定された値をそのまま
- category: 引数で指定された値（basic / cost / reduce / trouble / contract / case / compare）
- tags: 配列で 3〜5 個
- author: "原状回復ナビ編集部"
- publishedAt / updatedAt: 引数で指定された日付
- ogImage: "/images/og/<slug>.png"
- readMinutes: 本文文字数 / 400 で概算した整数
- faq: Q&A 5問前後（FAQPage 構造化データ用）
- relatedCompanies: 関連業者slug の配列。content/data/companies.json に存在する slug のみ。
  使用可能な slug 一覧: alpha, bravo, charlie, delta, echo, foxtrot, golf, hotel

絶対に守ること:
- supervisor フィールドは出力しない（監修体制が無いため、専門家監修を装う表現は禁止）
- 「いかがでしたでしょうか」「〜していきましょう」「〜することができます」「以下のような」など、
  ルール §2 に列挙した AI 典型表現を一切使わない
- 法的判断を要する論点は「弁護士に相談を」と促す形で記述
- 数値・固有名詞は推測で書かず、不確実なら「公式サイトをご確認ください」と退避
- 内部リンクとして既存3記事への参照を最低1〜2本入れる:
  - /column/basic/what-is-genjo-kaifuku（基礎知識）
  - /column/cost/soba-by-tsubo（坪単価相場）
  - /column/reduce/how-to-reduce（減額手法）
- 一括見積もりへの導線（/quote）を末尾に1つ以上入れる`;
}

function buildUserPrompt(row: Row): string {
  return `次のキーワードで記事を1本執筆してください。

- 主軸キーワード: ${row.keyword}
- 想定検索意図: ${row.intent}
- カテゴリ: ${row.category}
- 目標文字数: ${row.target_chars}字（本文ベース、frontmatter は文字数に含まない）
- slug: ${row.slug}
- publishedAt: ${TODAY}
- updatedAt: ${TODAY}

完全な MDX ファイル（frontmatter + 本文）を出力してください。`;
}

/** Anthropic API を1回呼び、生成された MDX 文字列を返す */
async function generateOnce(
  client: Anthropic,
  row: Row,
  systemPrompt: string,
): Promise<string> {
  const targetChars = Number.parseInt(row.target_chars, 10) || 6000;
  // 日本語は 1 char ≒ 1〜2 token。target × 2 + 思考分の余裕で max_tokens を決める
  const maxTokens = Math.min(64000, Math.max(8000, targetChars * 3));

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: maxTokens,
    thinking: { type: "adaptive" },
    output_config: { effort: "high" },
    system: [
      {
        type: "text",
        text: systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: buildUserPrompt(row) }],
  });

  const message = await stream.finalMessage();
  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  return text;
}

/** frontmatter + 本文の最低限の妥当性検証 */
function validateMdx(text: string): { ok: true } | { ok: false; reason: string } {
  if (!text.startsWith("---")) return { ok: false, reason: "no_frontmatter" };
  let parsed;
  try {
    parsed = matter(text);
  } catch (e) {
    return { ok: false, reason: `parse_error:${(e as Error).message}` };
  }
  if (!parsed.data.title) return { ok: false, reason: "missing_title" };
  if (!parsed.data.slug) return { ok: false, reason: "missing_slug" };
  if (!parsed.data.category) return { ok: false, reason: "missing_category" };
  if (parsed.content.trim().length < 1000) {
    return { ok: false, reason: `body_too_short:${parsed.content.trim().length}` };
  }
  if ("supervisor" in parsed.data) {
    return { ok: false, reason: "supervisor_field_present" };
  }
  return { ok: true };
}

/** 1行の処理 */
async function processRow(
  client: Anthropic,
  row: Row,
  systemPrompt: string,
  tag: string,
): Promise<Result> {
  if (!(VALID_CATEGORIES as readonly string[]).includes(row.category)) {
    console.log(`⚠️  ${tag} → category "${row.category}" が無効`);
    return { ok: false, row, reason: `invalid_category:${row.category}` };
  }

  const outDir = path.join(ARTICLES_ROOT, row.category);
  const outPath = path.join(outDir, `${row.slug}.mdx`);

  if (await fileExists(outPath)) {
    console.log(
      `⏭️  ${tag} → 既存ファイルがあるためスキップ: ${path.relative(PROJECT_ROOT, outPath)}`,
    );
    return {
      ok: true,
      row,
      outPath,
      chars: 0,
      elapsedSec: 0,
    };
  }

  console.log(`✍️  ${tag} → 生成開始 (target ${row.target_chars}字)`);
  const start = Date.now();
  let mdx: string;
  try {
    mdx = await generateOnce(client, row, systemPrompt);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.log(`❌ ${tag} → API エラー: ${msg}`);
    return { ok: false, row, reason: `api_error:${msg}` };
  }
  const elapsedSec = (Date.now() - start) / 1000;

  const valid = validateMdx(mdx);
  if (!valid.ok) {
    console.log(`❌ ${tag} → 検証失敗: ${valid.reason}`);
    return { ok: false, row, reason: valid.reason };
  }

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(outPath, mdx, "utf-8");
  const body = mdx.replace(/^---\n[\s\S]*?\n---\n/, "");
  console.log(
    `✅ ${tag} → ${path.relative(PROJECT_ROOT, outPath)} (${body.length}字, ${elapsedSec.toFixed(1)}s)`,
  );
  return { ok: true, row, outPath, chars: body.length, elapsedSec };
}

/* ========== メイン ========== */

async function main() {
  // RECAPTCHA_ACTION は将来の拡張ポイント（現状は記録のみ）
  void RECAPTCHA_ACTION;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error(
      "❌ ANTHROPIC_API_KEY が設定されていません。.env.local または環境変数で指定してください。",
    );
    process.exit(1);
  }

  const rows = await readCsv(KEYWORDS_CSV);
  if (rows.length === 0) {
    console.error(`❌ ${KEYWORDS_CSV} にキーワードが見つかりません`);
    process.exit(1);
  }
  console.log(`📋 ${rows.length} 件のキーワードを処理します（model: ${MODEL}）`);

  const rules = await loadRules();
  const systemPrompt = buildSystemPrompt(rules);

  const client = new Anthropic({ apiKey });

  const results: Result[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const tag = `[${i + 1}/${rows.length}] ${row.keyword}`;
    results.push(await processRow(client, row, systemPrompt, tag));
  }

  /* ========== 結果サマリ ========== */

  const generated = results.filter(
    (r): r is Extract<Result, { ok: true }> => r.ok && r.chars > 0,
  );
  const skipped = results.filter(
    (r): r is Extract<Result, { ok: true }> => r.ok && r.chars === 0,
  );
  const failed = results.filter(
    (r): r is Extract<Result, { ok: false }> => !r.ok,
  );

  console.log("\n=== 結果 ===");
  console.log(`生成: ${generated.length} 件`);
  console.log(`スキップ: ${skipped.length} 件 (既存ファイルあり)`);
  console.log(`失敗: ${failed.length} 件`);

  if (generated.length > 0) {
    const totalChars = generated.reduce((s, r) => s + r.chars, 0);
    const totalSec = generated.reduce((s, r) => s + r.elapsedSec, 0);
    console.log(
      `  合計 ${totalChars.toLocaleString()}字 / 所要 ${totalSec.toFixed(1)}秒`,
    );
  }

  if (failed.length > 0) {
    console.log("\n失敗詳細:");
    for (const f of failed) {
      console.log(`  - ${f.row.keyword} (${f.row.slug}): ${f.reason}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
