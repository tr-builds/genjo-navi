/**
 * MDX frontmatter のスキーマ検証。
 *
 * `.cursor/rules/article-tone.md` §7、`scripts/generate-articles.ts` の
 * validateMdx を踏襲しつつ、companies.json の有効 slug 整合まで見る。
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import matter from "gray-matter";

import { ALL_CATEGORIES, type ArticleCategory } from "../../../lib/mdx";

export type ValidationResult = {
  ok: boolean;
  /** frontmatter のうち、検証に通った値 */
  data: Record<string, unknown>;
  /** 本文（frontmatter を除いた markdown） */
  body: string;
  /** 検出した不正の説明（複数） */
  issues: string[];
};

const REQUIRED_FIELDS = ["title", "description", "slug", "category", "publishedAt", "updatedAt"];
const FORBIDDEN_FIELDS = ["supervisor"];

export async function loadValidCompanySlugs(rootDir: string): Promise<Set<string>> {
  // companies は lib/companies.ts に直書きされているケースと
  // content/data/companies.json があるケースの両方に対応
  const jsonPath = path.join(rootDir, "content", "data", "companies.json");
  try {
    const raw = await fs.readFile(jsonPath, "utf-8");
    const arr = JSON.parse(raw) as Array<{ slug?: string }>;
    return new Set(arr.map((c) => c.slug).filter((s): s is string => typeof s === "string"));
  } catch {
    // フォールバック: 既知の8社（generate-articles.ts と同じ）
    return new Set([
      "alpha",
      "bravo",
      "charlie",
      "delta",
      "echo",
      "foxtrot",
      "golf",
      "hotel",
    ]);
  }
}

export async function validateMdx(
  mdxText: string,
  opts: { rootDir: string; expectedCategory?: ArticleCategory; expectedSlug?: string },
): Promise<ValidationResult> {
  const issues: string[] = [];

  if (!mdxText.startsWith("---")) {
    return { ok: false, data: {}, body: "", issues: ["frontmatter が無い（先頭が --- でない）"] };
  }

  let parsed: ReturnType<typeof matter>;
  try {
    parsed = matter(mdxText);
  } catch (e) {
    return {
      ok: false,
      data: {},
      body: "",
      issues: [`frontmatter パース失敗: ${(e as Error).message}`],
    };
  }

  const data = parsed.data as Record<string, unknown>;
  const body = parsed.content;

  for (const f of REQUIRED_FIELDS) {
    if (!(f in data) || data[f] === "" || data[f] === null || data[f] === undefined) {
      issues.push(`必須フィールド欠落: ${f}`);
    }
  }
  for (const f of FORBIDDEN_FIELDS) {
    if (f in data) issues.push(`禁止フィールド検出: ${f}`);
  }

  // category 検証
  const cat = String(data.category ?? "");
  if (!ALL_CATEGORIES.includes(cat as ArticleCategory)) {
    issues.push(`category "${cat}" が ALL_CATEGORIES に存在しない`);
  } else if (opts.expectedCategory && cat !== opts.expectedCategory) {
    issues.push(`category "${cat}" が期待値 "${opts.expectedCategory}" と不一致`);
  }

  // slug 検証
  if (opts.expectedSlug && data.slug !== opts.expectedSlug) {
    issues.push(`slug "${data.slug}" が期待値 "${opts.expectedSlug}" と不一致`);
  }

  // title / description 長さ
  const title = String(data.title ?? "");
  if (title.length === 0) issues.push("title が空");
  else if (title.length > 32) issues.push(`title が32字超（${title.length}字）`);

  const description = String(data.description ?? "");
  if (description.length === 0) issues.push("description が空");
  else if (description.length > 120) issues.push(`description が120字超（${description.length}字）`);

  // FAQ 検証
  if (Array.isArray(data.faq)) {
    if (data.faq.length < 3) issues.push(`FAQ が${data.faq.length}問（最低5問推奨）`);
    for (const [i, item] of data.faq.entries()) {
      if (!item || typeof item !== "object") {
        issues.push(`faq[${i}] が object でない`);
        continue;
      }
      const obj = item as Record<string, unknown>;
      if (typeof obj.q !== "string" || typeof obj.a !== "string") {
        issues.push(`faq[${i}] に q/a が無い`);
      }
    }
  } else {
    issues.push("faq が配列でない");
  }

  // relatedCompanies 整合
  if (Array.isArray(data.relatedCompanies)) {
    const validSlugs = await loadValidCompanySlugs(opts.rootDir);
    for (const s of data.relatedCompanies) {
      if (typeof s !== "string" || !validSlugs.has(s)) {
        issues.push(`relatedCompanies に未知の slug: ${String(s)}`);
      }
    }
  }

  // 本文長さ
  if (body.trim().length < 1000) {
    issues.push(`本文が短すぎる（${body.trim().length}字、最低1000字以上）`);
  }

  return { ok: issues.length === 0, data, body, issues };
}
