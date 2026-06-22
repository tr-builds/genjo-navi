import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BookOpen } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ArticleList } from "@/components/article/ArticleList";
import {
  ALL_CATEGORIES,
  CATEGORY_LABEL,
  getAllArticles,
  getAllTags,
  type ArticleCategory,
} from "@/lib/mdx";

const SITE_URL = "https://genjo-navi.jp";

function isCategory(s: string): s is ArticleCategory {
  return (ALL_CATEGORIES as string[]).includes(s);
}

export async function generateStaticParams() {
  return ALL_CATEGORIES.map((category) => ({ category }));
}

type Params = Promise<{ category: string }>;
type SearchParams = Promise<{ tag?: string; page?: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const label = CATEGORY_LABEL[category];
  return {
    title: `${label}のコラム`,
    description: `オフィス原状回復・B工事の${label}カテゴリの実務記事一覧。`,
    alternates: { canonical: `${SITE_URL}/column/${category}` },
  };
}

export default async function ColumnCategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { category } = await params;
  if (!isCategory(category)) notFound();

  const { tag, page } = await searchParams;
  const all = await getAllArticles();
  const tags = await getAllTags();

  const categoryCounts = countByCategory(all);
  const filtered = all.filter((a) => a.category === category);
  const pageNum = Number.parseInt(page ?? "1", 10) || 1;

  return (
    <main className="border-t border-border/60 bg-background py-12 md:py-14">
      <div className="mx-auto w-full max-w-6xl px-6">
        <header className="mb-10">
          <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
            <BookOpen className="size-3" />
            {CATEGORY_LABEL[category]}
          </Badge>
          <h1 className="mt-4 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
            {CATEGORY_LABEL[category]}のコラム
          </h1>
          <p className="mt-3 text-base leading-body text-muted-foreground">
            {CATEGORY_LABEL[category]}カテゴリの実務記事一覧。{filtered.length}件公開中。
          </p>
        </header>

        <ArticleList
          articles={filtered}
          tags={tags}
          categoryCounts={categoryCounts}
          page={pageNum}
          tag={tag}
          activeCategory={category}
          basePath={`/column/${category}`}
        />
      </div>
    </main>
  );
}

function countByCategory(
  articles: { category: ArticleCategory }[],
): Record<ArticleCategory, number> {
  const out = ALL_CATEGORIES.reduce(
    (acc, c) => ({ ...acc, [c]: 0 }),
    {} as Record<ArticleCategory, number>,
  );
  for (const a of articles) out[a.category] = (out[a.category] ?? 0) + 1;
  return out;
}
