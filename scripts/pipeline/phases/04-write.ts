/**
 * Phase 4: 執筆エージェント。
 *
 * Phase 3 の Outline を入力として、Claude に MDX を生成させる。
 *
 * - システムプロンプトは scripts/generate-articles.ts と同じ方針（.cursor/rules/article-tone.md を注入）
 * - 出力後 ai-tone-check で機械的に NG 表現を検査
 * - NG ヒットがあれば Claude に修正を依頼（最大 2 回）
 * - 最後に frontmatter スキーマを検証して MDX を保存
 *
 * 既存の generate-articles.ts はバッチ生成用に残し、Phase 4 は単発の
 * outline ベース執筆として独立して動かす。
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { complete, loadArticleToneRules } from "../lib/llm";
import { buildToneFixInstructions, checkArticleTone } from "../lib/ai-tone-check";
import { validateMdx } from "../lib/frontmatter";
import { persistPhaseOutput, RunLogger } from "../lib/log";
import type {
  KeywordPlan,
  Outline,
  ResearchPack,
  RunContext,
  WrittenArticle,
} from "../lib/types";

const PHASE_TAG = "phase-4";
const MAX_TONE_LOOPS = 2;

export async function runPhase4(
  ctx: RunContext,
  plan: KeywordPlan,
  outline: Outline,
  research: ResearchPack,
  logger: RunLogger,
): Promise<WrittenArticle> {
  const tone = await loadArticleToneRules(ctx.rootDir);
  const today = new Date().toISOString().slice(0, 10);

  const system = buildSystemPrompt(tone);
  const initialUser = buildInitialUserPrompt(plan, outline, research, today);

  // 80%ドラフト → トーンチェック → 修正ループ
  logger.info(`執筆開始 (${plan.slug})`, { phase: PHASE_TAG });
  const start = Date.now();

  let mdx = await generateOnce(system, initialUser, plan.targetChars, logger);
  let toneLoops = 0;
  let toneCheckHits: Record<string, number> = {};

  for (let attempt = 0; attempt < MAX_TONE_LOOPS; attempt++) {
    const body = stripFrontmatter(mdx);
    const toneResult = checkArticleTone(body);
    toneCheckHits = toneResult.hits;
    logger.info(`トーンチェック (loop ${attempt}): ${toneResult.summary}`, { phase: PHASE_TAG });
    if (toneResult.ok) break;

    toneLoops = attempt + 1;
    const fixInstructions = buildToneFixInstructions(toneResult);
    const fixUser =
      `次の MDX 本文に、AI 典型表現が含まれています。意味と構成を保ったまま、` +
      `指摘された箇所を自然な日本語に書き換えた完全な MDX を再出力してください。\n\n` +
      `# 検出された問題\n${fixInstructions}\n\n# 現在の MDX\n${mdx}`;
    mdx = await generateOnce(system, fixUser, plan.targetChars, logger);
  }

  const elapsedSec = (Date.now() - start) / 1000;

  // frontmatter 検証
  const validation = await validateMdx(mdx, {
    rootDir: ctx.rootDir,
    expectedCategory: plan.category,
    expectedSlug: plan.slug,
  });

  // ファイル書き込み（dryRun でも書き出しはする＝Phase 6 の git ops のみ抑止）
  // 保存前に MDX 互換性のための機械的サニタイズ
  const sanitizedMdx = sanitizeMdx(mdx);
  const outDir = path.join(ctx.rootDir, "content", "articles", plan.category);
  await fs.mkdir(outDir, { recursive: true });
  const mdxPath = path.join(outDir, `${plan.slug}.mdx`);

  // 既存ファイルの破壊的上書き防止（PIPELINE_ALLOW_OVERWRITE=true で意図的にOverride可）
  try {
    await fs.access(mdxPath);
    if (process.env.PIPELINE_ALLOW_OVERWRITE !== "true") {
      throw new Error(
        `${path.relative(ctx.rootDir, mdxPath)} が既に存在します。意図的な上書きなら PIPELINE_ALLOW_OVERWRITE=true を指定してください。`,
      );
    }
    logger.warn(`既存ファイルを上書きします: ${path.relative(ctx.rootDir, mdxPath)}`, {
      phase: PHASE_TAG,
    });
  } catch (e) {
    // ENOENT はOK（新規書き込みケース）。それ以外は上の throw を伝播
    if ((e as NodeJS.ErrnoException).code !== "ENOENT" && (e as Error).message.includes("既に存在")) {
      throw e;
    }
  }
  await fs.writeFile(mdxPath, sanitizedMdx, "utf-8");

  const result: WrittenArticle = {
    mdxPath,
    bodyChars: validation.body.length,
    toneCheckHits,
    toneLoops,
    elapsedSec,
    frontmatterValid: validation.ok,
    frontmatterIssues: validation.issues,
  };

  persistPhaseOutput(ctx, 4, result);
  if (!validation.ok) {
    logger.warn(`frontmatter 検証 NG: ${validation.issues.join(" / ")}`, { phase: PHASE_TAG });
  }
  logger.info(
    `執筆完了: ${path.relative(ctx.rootDir, mdxPath)} (${result.bodyChars}字, ${elapsedSec.toFixed(1)}s, toneLoops=${toneLoops})`,
    { phase: PHASE_TAG },
  );
  return result;
}

/* ==========================================================================
   プロンプト構築
   ========================================================================== */

function buildSystemPrompt(toneRules: string): string {
  return `あなたは原状回復ナビ（オフィス原状回復・B工事の比較メディア）のプロライターです。
以下の社内ルールに完全準拠した MDX 記事を執筆してください。

# 社内執筆ルール

${toneRules}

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
- relatedCompanies: 引数で指定された slug 配列をそのまま使う

絶対に守ること:
- supervisor フィールドは出力しない（監修体制が無いため、専門家監修を装う表現は禁止）
- 「いかがでしたでしょうか」「〜していきましょう」「〜することができます」「以下のような」など、
  ルール §2 に列挙した AI 典型表現を一切使わない
- 法的判断を要する論点は「弁護士に相談を」と促す形で記述
- 数値・固有名詞は推測で書かず、不確実なら「公式サイトをご確認ください」と退避
- 内部リンクは引数で指定された internalLinks のパスを使う
- 一括見積もりへの導線（/quote）を本文中に2箇所以上入れる
- 各 H2 の冒頭に1〜3文のリード文を入れる（いきなり表やリストに入らない）`;
}

function buildInitialUserPrompt(
  plan: KeywordPlan,
  outline: Outline,
  research: ResearchPack,
  today: string,
): string {
  const tweets = (research.primarySources?.twitter ?? []).filter(
    (t) => t.source === "oembed" && t.text && t.text.length > 30,
  );
  const ytTrans = (research.primarySources?.youtube ?? []).filter(
    (v) => v.transcript && v.transcript.length > 100,
  );

  // 一次情報パートを切り出してビルド
  const primarySourceBlock = buildPrimarySourceBlock(tweets, ytTrans);

  return `次の構成案で MDX 記事を1本執筆してください。

# 基本情報
- メイン KW: ${plan.keyword}
- 検索意図: ${plan.intent}
- カテゴリ: ${plan.category}
- 目標文字数: ${plan.targetChars}字（本文ベース、frontmatter は文字数に含まない）
- slug: ${plan.slug}
- publishedAt: ${today}
- updatedAt: ${today}

# 確定 frontmatter
- title: ${outline.title}
- description: ${outline.description}
- relatedCompanies: ${JSON.stringify(outline.relatedCompanies)}
- internalLinks（本文中で必ず使う）: ${JSON.stringify(outline.internalLinks)}
- externalLinks（本文中で1つ以上引用）: ${JSON.stringify(outline.externalLinks.map((e) => `${e.title} (${e.url})`))}

# H2 構成

${outline.h2
    .map(
      (h, i) =>
        `## ${i + 1}. ${h.title}（coverage: ${h.coverage}）\n` +
        `- 採用理由: ${h.rationale}\n` +
        `- 主要ソース: ${h.primarySource ?? "（指定なし）"}\n` +
        (h.h3.length > 0 ? `- H3: ${h.h3.join(" / ")}` : ""),
    )
    .join("\n\n")}

# FAQ 種

${outline.faqSeed.map((f, i) => `Q${i + 1}: ${f.q}${f.a ? `\nA${i + 1}: ${f.a}` : ""}`).join("\n\n")}

${primarySourceBlock}

# E-E-A-T 強化指示（重要）

- **X からの引用**: 上記ツイートの中から最低1件、本文中で自然に引用すること。
  形式: 「@<username> も指摘するように、〇〇〇〇」+ ツイートURLへの<a target="_blank" rel="noopener">リンク</a>。
  blockquoteブロック使用禁止。インラインで自然に組み込む。

- **YouTube からの引用**: 字幕付き動画があれば、最低1件、字幕の発言内容を引用すること。
  形式: 「〇〇チャンネルでは『◯◯◯』と語られている」+ 動画URLへのリンク。

- 一次情報の捏造は厳禁。引用する場合は上記に提示された実テキストのみ使用。
  もし提示が無いか質が悪ければ、その引用は省略してOK。

完全な MDX ファイル（frontmatter + 本文）だけを出力してください。`;
}

function buildPrimarySourceBlock(
  tweets: Array<{ url: string; authorHandle?: string; authorName?: string; text?: string }>,
  ytTrans: Array<{ url: string; title: string; channelTitle?: string; transcript?: string }>,
): string {
  const lines: string[] = [];

  if (tweets.length > 0) {
    lines.push(`# 一次情報: X (Twitter) 投稿（本文中で最低1件引用すること）\n`);
    tweets.forEach((t, i) => {
      lines.push(
        `## ツイート${i + 1}\n- URL: ${t.url}\n- @${t.authorHandle ?? "?"} (${t.authorName ?? "?"})\n- 本文:\n${t.text}\n`,
      );
    });
  }

  if (ytTrans.length > 0) {
    lines.push(`\n# 一次情報: YouTube 字幕（要約・引用してOK、最低1件）\n`);
    ytTrans.forEach((v, i) => {
      // 字幕は長いので 1500 字程度に切り詰める（プロンプト肥大化防止）
      const transcript = (v.transcript ?? "").slice(0, 1500);
      lines.push(
        `## 動画${i + 1}: ${v.title}\n- URL: ${v.url}\n- チャンネル: ${v.channelTitle ?? "?"}\n- 字幕抜粋:\n${transcript}\n`,
      );
    });
  }

  return lines.join("\n");
}

async function generateOnce(
  system: string,
  user: string,
  targetChars: number,
  logger: RunLogger,
): Promise<string> {
  // 日本語は 1 char ≒ 1〜2 token。target × 3 で thinking + 出力に余裕を持たせる
  const maxTokens = Math.min(64000, Math.max(8000, targetChars * 3));

  const { text, inputTokens, outputTokens, provider, model } = await complete(system, user, {
    maxTokens,
    cacheSystem: true,
    effort: "high",
    thinking: true,
  });
  logger.debug(`LLM ${provider}/${model} tokens in:${inputTokens} out:${outputTokens}`, {
    phase: PHASE_TAG,
  });
  return text;
}

function stripFrontmatter(mdx: string): string {
  return mdx.replace(/^---\n[\s\S]*?\n---\n/, "");
}

/**
 * MDX 互換性のための機械的サニタイズ。
 *
 * Gemini や Claude が稀に出してしまう非自己終了 HTML タグを補正する。
 * MDX (next-mdx-remote) は JSX 文法に基づくため、`<br>` のような HTML4
 * 風の書き方は build 時に "Expected a closing tag" エラーになる。
 */
function sanitizeMdx(mdx: string): string {
  let out = mdx;
  // void 要素を自己終了形式へ
  const voidTags = ["br", "hr", "img", "input", "meta", "link", "wbr", "source", "area", "col"];
  for (const tag of voidTags) {
    // <br> → <br />、<br/> → <br />（属性なしの単純ケース）
    out = out.replace(new RegExp(`<${tag}\\s*>`, "g"), `<${tag} />`);
    // <br attr="x"> 形式（属性付きで自己終了されていないもの）
    out = out.replace(
      new RegExp(`<${tag}(\\s+[^/>]*[^/\\s])>`, "g"),
      `<${tag}$1 />`,
    );
  }
  return out;
}
