import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

import type {
  CompanyCase,
  CompanyRatingDetail,
  CompanyReview,
} from "@/types";

export const COMPANY_REVIEWS_ROOT = path.join(
  process.cwd(),
  "content",
  "companies",
);

const RATING_KEYS = ["cost", "speed", "expertise", "support", "results"] as const;

function isRatingDetail(raw: unknown): raw is CompanyRatingDetail {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  return RATING_KEYS.every(
    (k) => typeof r[k] === "number" && (r[k] as number) >= 0 && (r[k] as number) <= 5,
  );
}

function parseCases(raw: unknown): CompanyCase[] {
  if (!Array.isArray(raw)) return [];
  const out: CompanyCase[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.title === "string" &&
      typeof r.scale === "string" &&
      typeof r.reduction === "string" &&
      typeof r.description === "string"
    ) {
      out.push({
        title: r.title,
        scale: r.scale,
        reduction: r.reduction,
        description: r.description,
      });
    }
  }
  return out;
}

function parseStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map(String) : [];
}

export async function getCompanyReview(
  slug: string,
): Promise<CompanyReview | null> {
  const fullPath = path.join(COMPANY_REVIEWS_ROOT, `${slug}.mdx`);
  let raw: string;
  try {
    raw = await fs.readFile(fullPath, "utf-8");
  } catch {
    return null;
  }
  const { data, content } = matter(raw);
  if (!isRatingDetail(data.ratingDetail)) {
    console.warn(`[company-mdx] ratingDetail invalid for ${slug}`);
    return null;
  }
  return {
    slug,
    ratingDetail: data.ratingDetail,
    cases: parseCases(data.cases),
    recommendedFor: parseStringArray(data.recommendedFor),
    ogTagline: typeof data.ogTagline === "string" ? data.ogTagline : undefined,
    source: content,
  };
}

export async function getAllCompanyReviewSlugs(): Promise<string[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(COMPANY_REVIEWS_ROOT);
  } catch {
    return [];
  }
  return entries
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => f.replace(/\.mdx$/, ""));
}
