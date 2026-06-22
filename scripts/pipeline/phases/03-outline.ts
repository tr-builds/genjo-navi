/**
 * Phase 3: 設計エージェント。
 *
 * Phase 2 で集めた競合 H2 と固定権威ソースを Claude に渡して、
 * 「共通6-7割 + 独自3-4割」のH2構成案を JSON で生成させる。
 *
 * 出力 Outline は Phase 4 にそのまま渡される。
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { complete, extractJson, loadArticleToneRules } from "../lib/llm";
import { loadValidCompanySlugs } from "../lib/frontmatter";
import { persistPhaseOutput, RunLogger } from "../lib/log";
import type {
  KeywordPlan,
  Outline,
  ResearchPack,
  RunContext,
} from "../lib/types";

const PHASE_TAG = "phase-3";

export async function runPhase3(
  ctx: RunContext,
  plan: KeywordPlan,
  research: ResearchPack,
  logger: RunLogger,
): Promise<Outline> {
  const tone = await loadArticleToneRules(ctx.rootDir);
  const validSlugs = Array.from(await loadValidCompanySlugs(ctx.rootDir));

  // 既存記事タイトル一覧（内部リンク候補のため）
  const existing = await listExistingArticleSummaries(ctx.rootDir);

  const fetchedSerp = research.serp.filter((s) => s.fetched);
  const tweets = (research.primarySources?.twitter ?? []).filter(
    (t) => t.source === "oembed" && t.text && t.text.length > 30,
  );
  const youtubeWithTranscript = (research.primarySources?.youtube ?? []).filter(
    (v) => v.transcript && v.transcript.length > 100,
  );
  const youtubeMetaOnly = (research.primarySources?.youtube ?? []).filter(
    (v) => !v.transcript,
  );

  const system = `あなたは原状回復ナビのSEO編集者です。検索意図を満たしつつ、独自パートで差別化された記事構成案を JSON で出力します。

# 執筆ルール（必読）

${tone}`;

  const user = `# キーワード
- メイン KW: ${plan.keyword}
- 検索意図: ${plan.intent}
- カテゴリ: ${plan.category}
- 目標文字数: ${plan.targetChars}字
- スラッグ: ${plan.slug}

# 競合 SERP の H2 構造（${fetchedSerp.length}サイト分）

${fetchedSerp
    .map(
      (s, i) =>
        `## サイト${i + 1}: ${s.title || s.url}\nURL: ${s.url}\nH2:\n${s.h2s.map((h) => `  - ${h}`).join("\n")}`,
    )
    .join("\n\n") || "(取得失敗。Geminiの一般知識で構成を組んでください)"}

# 一次情報: X (Twitter) で見つかった現場の声（${tweets.length}件）

${tweets.length > 0
    ? tweets
        .map(
          (t, i) =>
            `## ツイート${i + 1}\nURL: ${t.url}\n投稿者: ${t.authorName ?? "不明"} (@${t.authorHandle ?? "?"})\n本文:\n${t.text}`,
        )
        .join("\n\n")
    : "(取得できず)"}

# 一次情報: YouTube 関連動画${youtubeWithTranscript.length > 0 ? "（字幕全文付き）" : ""}（合計${youtubeWithTranscript.length + youtubeMetaOnly.length}本）

${
  youtubeWithTranscript.length > 0
    ? youtubeWithTranscript
        .map(
          (v, i) =>
            `## 動画${i + 1}: ${v.title}\nチャンネル: ${v.channelTitle ?? "不明"}\nURL: ${v.url}\n再生数: ${v.viewCount ?? "?"}\n字幕（要約参考）:\n${truncate(v.transcript ?? "", 1500)}`,
        )
        .join("\n\n")
    : ""
}
${
  youtubeMetaOnly.length > 0
    ? youtubeMetaOnly
        .map((v) => `- ${v.title} (${v.url}, 再生数 ${v.viewCount ?? "?"})`)
        .join("\n")
    : ""
}
${
  youtubeWithTranscript.length === 0 && youtubeMetaOnly.length === 0
    ? "(取得できず)"
    : ""
}

# 固定権威ソース（外部リンク候補）

${research.authorities.map((a) => `- ${a.title} (${a.url})`).join("\n")}

# 当サイトの既存記事（内部リンク候補、自身の slug を除く）

${existing
    .filter((a) => a.slug !== plan.slug)
    .map((a) => `- /column/${a.category}/${a.slug} ｜ ${a.title}`)
    .join("\n")}

# 提携業者の slug 一覧（relatedCompanies に使えるのはこれだけ）

${validSlugs.join(", ")}

# あなたのタスク

検索上位の H2 を分析し、出現率の高い「共通パート」(全体の60-70%) と、独自パート (30-40%)を混ぜた H2 構成を設計してください。
**独自パートの primarySource は、以下のいずれかを必ず指定**してください（E-E-A-T 強化のため）:
- 「X一次情報: ツイートN番」(具体的な投稿者の発言を引用する H2)
- 「YouTube一次情報: 動画N番」(動画字幕からの引用)
- 「提携業者: <slug>」(取材データ・削減事例)
- 「編集部の見解」(中立メディアとしての率直な解説)
- 「国交省ガイドライン」など権威ソース引用

# 必ず守る制約

- H2 は 6〜10 個
- 各 H2 に 0〜3 個の H3 を添える
- 1 H2 = 400〜800 字 を目安
- 「〇〇とは」「〇〇の特徴」のような型通りの見出しの連発を避ける
- coverage は "common"（出現率50%以上を踏襲）/ "unique"（出現率25%以下 or 0%、独自設計）のいずれか
- title は 32 字以内、KW を必ず含める
- description は 120 字以内、検索意図を満たす1〜2文
- internalLinks は上記既存記事のパスを 3〜5 件
- relatedCompanies は上記 slug から 3 件選ぶ（カテゴリと記事内容に合うもの）
- faqSeed は5問（回答は a を空欄でも構わない、Phase 4 で本文と整合させる）
- supervisor 等の監修体制を装うフィールドは絶対に含めない

# 出力フォーマット

次の JSON だけを出力してください。前置き・後書き・コードフェンス不要:

{
  "keyword": "${plan.keyword}",
  "category": "${plan.category}",
  "slug": "${plan.slug}",
  "title": "...",
  "description": "...",
  "h2": [
    { "title": "...", "coverage": "common", "rationale": "...", "h3": ["...", "..."], "primarySource": "..." }
  ],
  "internalLinks": ["/column/.../..."],
  "externalLinks": [{ "url": "...", "title": "...", "relevance": "..." }],
  "faqSeed": [{ "q": "...", "a": "" }],
  "relatedCompanies": ["..."]
}`;

  logger.info("Claude に構成案を依頼中...", { phase: PHASE_TAG });
  const { text, inputTokens, outputTokens } = await complete(system, user, {
    maxTokens: 6000,
    cacheSystem: true,
    effort: "high",
  });
  logger.info(`Claude 応答 in:${inputTokens} out:${outputTokens}`, { phase: PHASE_TAG });

  const outline = extractJson<Outline>(text);

  // 簡易バリデーション
  if (!outline.h2 || outline.h2.length < 5) {
    throw new Error(`Outline の h2 が ${outline.h2?.length ?? 0} 個（5未満）`);
  }
  if (outline.title.length > 32) {
    logger.warn(`title が ${outline.title.length}字（32超）`, { phase: PHASE_TAG });
  }
  if (outline.description.length > 120) {
    logger.warn(`description が ${outline.description.length}字（120超）`, { phase: PHASE_TAG });
  }

  persistPhaseOutput(ctx, 3, outline);
  logger.info(`Outline 完成: H2=${outline.h2.length} 個（共通 ${outline.h2.filter((h) => h.coverage === "common").length} / 独自 ${outline.h2.filter((h) => h.coverage === "unique").length}）`, {
    phase: PHASE_TAG,
  });
  return outline;
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

async function listExistingArticleSummaries(
  rootDir: string,
): Promise<Array<{ category: string; slug: string; title: string }>> {
  const matter = (await import("gray-matter")).default;
  const root = path.join(rootDir, "content", "articles");
  const out: Array<{ category: string; slug: string; title: string }> = [];
  let cats: string[];
  try {
    cats = await fs.readdir(root);
  } catch {
    return out;
  }
  for (const cat of cats) {
    const dir = path.join(root, cat);
    let files: string[];
    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const f of files) {
      if (!f.endsWith(".mdx")) continue;
      const raw = await fs.readFile(path.join(dir, f), "utf-8");
      const { data } = matter(raw);
      out.push({
        category: cat,
        slug: f.replace(/\.mdx$/, ""),
        title: String(data.title ?? f),
      });
    }
  }
  return out;
}
