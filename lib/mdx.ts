import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import GithubSlugger from "github-slugger";

export const ARTICLES_ROOT = path.join(process.cwd(), "content", "articles");

export type ArticleCategory =
  | "basic"
  | "cost"
  | "reduce"
  | "trouble"
  | "contract"
  | "case"
  | "compare";

export const CATEGORY_LABEL: Record<ArticleCategory, string> = {
  basic: "基礎知識",
  cost: "費用・相場",
  reduce: "減額交渉",
  trouble: "トラブル対応",
  contract: "契約・法務",
  case: "削減事例",
  compare: "業者比較",
};

export const ALL_CATEGORIES: ArticleCategory[] = [
  "basic",
  "cost",
  "reduce",
  "trouble",
  "contract",
  "case",
  "compare",
];

export type ArticleFaq = { q: string; a: string };

export type ArticleMeta = {
  category: ArticleCategory;
  categoryLabel: string;
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  readMinutes?: number;
  tags?: string[];
  author?: string;
  ogImage?: string;
  faq?: ArticleFaq[];
  /** 関連業者の slug（lib/companies.ts の COMPANIES と照合） */
  relatedCompanies?: string[];
};

export type Article = {
  meta: ArticleMeta;
  /** MDX 本文（frontmatter を除いた raw markdown） */
  source: string;
};

export type TocItem = {
  id: string;
  title: string;
  level: 2 | 3;
  children?: TocItem[];
};

function isCategory(s: string): s is ArticleCategory {
  return (ALL_CATEGORIES as string[]).includes(s);
}

function toMeta(category: ArticleCategory, slug: string, data: Record<string, unknown>): ArticleMeta | null {
  if (!data.title || !data.description || !data.publishedAt) return null;
  return {
    category,
    categoryLabel: CATEGORY_LABEL[category],
    slug,
    title: String(data.title),
    description: String(data.description),
    publishedAt: String(data.publishedAt),
    updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
    readMinutes:
      typeof data.readMinutes === "number" ? data.readMinutes : undefined,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : undefined,
    author: data.author ? String(data.author) : undefined,
    ogImage: data.ogImage ? String(data.ogImage) : undefined,
    faq: parseFaq(data.faq),
    relatedCompanies: Array.isArray(data.relatedCompanies)
      ? data.relatedCompanies.map(String)
      : undefined,
  };
}

function parseFaq(raw: unknown): ArticleFaq[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ArticleFaq[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).q === "string" &&
      typeof (item as Record<string, unknown>).a === "string"
    ) {
      out.push({
        q: (item as Record<string, string>).q,
        a: (item as Record<string, string>).a,
      });
    }
  }
  return out.length > 0 ? out : undefined;
}

/* ==========================================================================
   Article query helpers
   ========================================================================== */
export async function getAllArticles(): Promise<ArticleMeta[]> {
  const articles: ArticleMeta[] = [];
  let entries: string[];
  try {
    entries = await fs.readdir(ARTICLES_ROOT);
  } catch {
    return [];
  }

  for (const entry of entries) {
    if (!isCategory(entry)) continue;
    const categoryDir = path.join(ARTICLES_ROOT, entry);
    let files: string[];
    try {
      const stat = await fs.stat(categoryDir);
      if (!stat.isDirectory()) continue;
      files = await fs.readdir(categoryDir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith(".mdx")) continue;
      const fullPath = path.join(categoryDir, file);
      const raw = await fs.readFile(fullPath, "utf-8");
      const { data } = matter(raw);
      const slug = file.replace(/\.mdx$/, "");
      const meta = toMeta(entry, slug, data);
      if (!meta) {
        console.warn(`[mdx] frontmatter incomplete: ${fullPath}`);
        continue;
      }
      articles.push(meta);
    }
  }

  return articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function getArticlesByCategory(
  category: ArticleCategory,
): Promise<ArticleMeta[]> {
  const all = await getAllArticles();
  return all.filter((a) => a.category === category);
}

export async function getArticlesByTag(tag: string): Promise<ArticleMeta[]> {
  const all = await getAllArticles();
  return all.filter((a) => a.tags?.includes(tag));
}

export async function getAllTags(): Promise<{ tag: string; count: number }[]> {
  const all = await getAllArticles();
  const counts = new Map<string, number>();
  for (const a of all) {
    for (const t of a.tags ?? []) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }
  return Array.from(counts, ([tag, count]) => ({ tag, count })).sort(
    (a, b) => b.count - a.count,
  );
}

export async function getArticle(
  category: ArticleCategory,
  slug: string,
): Promise<Article | null> {
  const fullPath = path.join(ARTICLES_ROOT, category, `${slug}.mdx`);
  let raw: string;
  try {
    raw = await fs.readFile(fullPath, "utf-8");
  } catch {
    return null;
  }
  const { data, content } = matter(raw);
  const meta = toMeta(category, slug, data);
  if (!meta) return null;
  return { meta, source: content };
}

/* ==========================================================================
   Pagination helper
   ========================================================================== */
export type Paginated<T> = {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  perPage: number;
};

export function paginate<T>(items: T[], page: number, perPage = 10): Paginated<T> {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    currentPage,
    totalPages,
    totalItems,
    perPage,
  };
}

/* ==========================================================================
   TOC extractor — markdown ## と ### を h2/h3 として抽出。
   ID は github-slugger で生成（rehype-slug と同アルゴリズム）。
   ========================================================================== */
export function extractToc(source: string): {
  toc: TocItem[];
  idMap: Map<string, string>;
} {
  const toc: TocItem[] = [];
  const idMap = new Map<string, string>();
  const slugger = new GithubSlugger();
  let currentH2: TocItem | null = null;
  let inFence = false;

  for (const line of source.split("\n")) {
    // skip code blocks
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const m = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (!m) continue;
    const level = m[1].length as 2 | 3;
    const title = m[2].trim();
    const id = slugger.slug(title);
    idMap.set(title, id);

    if (level === 2) {
      currentH2 = { id, title, level, children: [] };
      toc.push(currentH2);
    } else if (currentH2) {
      currentH2.children!.push({ id, title, level });
    }
  }
  return { toc, idMap };
}
