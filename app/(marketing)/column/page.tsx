import type { Metadata } from "next";
import { BookOpen } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ArticleList } from "@/components/article/ArticleList";
import {
  ALL_CATEGORIES,
  getAllArticles,
  getAllTags,
  type ArticleCategory,
} from "@/lib/mdx";

const SITE_URL = "https://genjo-navi.jp";

export const metadata: Metadata = {
  title: "コラム一覧",
  description:
    "オフィス原状回復・B工事に関する実務記事を公開。費用相場、減額交渉、契約・法務、トラブル対応の実例を担当者向けに解説。",
  alternates: { canonical: `${SITE_URL}/column` },
};

type SearchParams = Promise<{ tag?: string; page?: string }>;

export default async function ColumnIndexPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { tag, page } = await searchParams;
  const all = await getAllArticles();
  const tags = await getAllTags();

  const categoryCounts = countByCategory(all);
  const pageNum = Number.parseInt(page ?? "1", 10) || 1;

  return (
    <main className="border-t border-border/60 bg-background py-12 md:py-14">
      <div className="mx-auto w-full max-w-6xl px-6">
        <header className="mb-10">
          <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
            <BookOpen className="size-3" />
            Column
          </Badge>
          <h1 className="mt-4 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
            コラム一覧
          </h1>
          <p className="mt-3 text-base leading-body text-muted-foreground">
            原状回復・B工事の実務記事を、契約・費用・交渉・トラブル対応の各カテゴリで公開しています。
          </p>
        </header>

        <ArticleList
          articles={all}
          tags={tags}
          categoryCounts={categoryCounts}
          page={pageNum}
          tag={tag}
          basePath="/column"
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
