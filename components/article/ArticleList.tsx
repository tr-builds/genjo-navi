import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Tag,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ALL_CATEGORIES,
  CATEGORY_LABEL,
  paginate,
  type ArticleCategory,
  type ArticleMeta,
} from "@/lib/mdx";

const PER_PAGE = 10;

type Props = {
  /** 表示対象記事（既にカテゴリ等で絞り済みでもOK） */
  articles: ArticleMeta[];
  /** 全タグ（サイドバー表示用） */
  tags: { tag: string; count: number }[];
  /** 全カテゴリ毎の件数（サイドバー表示用） */
  categoryCounts: Record<ArticleCategory, number>;
  /** クエリ */
  page: number;
  tag?: string;
  /** 現在のカテゴリ（カテゴリページの場合のみ） */
  activeCategory?: ArticleCategory;
  /** ページネーション・フィルタリンクの基底パス（"/column" or "/column/cost" 等） */
  basePath: string;
};

export function ArticleList({
  articles,
  tags,
  categoryCounts,
  page,
  tag,
  activeCategory,
  basePath,
}: Props) {
  const filtered = tag
    ? articles.filter((a) => a.tags?.includes(tag))
    : articles;
  const paged = paginate(filtered, page, PER_PAGE);

  const buildHref = (
    overrides: Partial<{ page: number; tag: string | null }>,
  ) => {
    const params = new URLSearchParams();
    const nextTag = overrides.tag === null ? undefined : (overrides.tag ?? tag);
    const nextPage = overrides.page ?? 1;
    if (nextTag) params.set("tag", nextTag);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_260px] lg:gap-12">
      {/* ===== Main ===== */}
      <div className="min-w-0">
        {/* Result header */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <p className="text-sm text-muted-foreground">
            <span className="font-en text-base font-bold text-foreground">
              {paged.totalItems}
            </span>
            <span className="mx-1">件</span>の記事
            {tag && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                #{tag}
                <Link
                  href={buildHref({ tag: null, page: 1 })}
                  className="ml-1 text-brand/70 hover:text-brand"
                  aria-label="タグフィルターを解除"
                >
                  ×
                </Link>
              </span>
            )}
          </p>
          <p className="font-en text-xs text-muted-foreground">
            Page {paged.currentPage} / {paged.totalPages}
          </p>
        </div>

        {/* Article cards */}
        {paged.items.length === 0 ? (
          <p className="mt-10 rounded-xl border border-dashed border-border bg-secondary/30 p-10 text-center text-sm text-muted-foreground">
            該当する記事がありません。
          </p>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {paged.items.map((a) => (
              <li key={`${a.category}/${a.slug}`}>
                <Card className="h-full border-0 ring-1 ring-border transition-shadow hover:shadow-card">
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="font-normal">
                        <FileText className="size-3" />
                        {a.categoryLabel}
                      </Badge>
                      <span className="font-en text-xs text-muted-foreground">
                        {a.publishedAt}
                      </span>
                    </div>
                    <CardTitle className="mt-2 text-base font-bold leading-heading text-foreground">
                      <Link
                        href={`/column/${a.category}/${a.slug}`}
                        className="transition-colors hover:text-brand"
                      >
                        {a.title}
                      </Link>
                    </CardTitle>
                    <CardDescription className="text-sm leading-body text-muted-foreground">
                      {a.description}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {a.readMinutes ? (
                        <>
                          <span className="font-en">{a.readMinutes}</span> 分
                        </>
                      ) : (
                        "目安なし"
                      )}
                    </span>
                    <Button
                      render={<Link href={`/column/${a.category}/${a.slug}`} />}
                      variant="ghost"
                      size="sm"
                    >
                      続きを読む
                      <ArrowRight className="size-3.5" data-icon="inline-end" />
                    </Button>
                  </CardFooter>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {paged.totalPages > 1 && (
          <nav
            aria-label="ページネーション"
            className="mt-8 flex items-center justify-center gap-2"
          >
            {paged.currentPage > 1 ? (
              <Button
                render={<Link href={buildHref({ page: paged.currentPage - 1 })} />}
                variant="outline"
                size="sm"
              >
                <ChevronLeft className="size-4" data-icon="inline-start" />
                前へ
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="size-4" data-icon="inline-start" />
                前へ
              </Button>
            )}
            <ul className="flex items-center gap-1">
              {Array.from({ length: paged.totalPages }, (_, i) => i + 1).map((n) => (
                <li key={n}>
                  <Link
                    href={buildHref({ page: n })}
                    aria-current={n === paged.currentPage ? "page" : undefined}
                    className={[
                      "grid size-8 place-items-center rounded-md border font-en text-sm transition-colors",
                      n === paged.currentPage
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground",
                    ].join(" ")}
                  >
                    {n}
                  </Link>
                </li>
              ))}
            </ul>
            {paged.currentPage < paged.totalPages ? (
              <Button
                render={<Link href={buildHref({ page: paged.currentPage + 1 })} />}
                variant="outline"
                size="sm"
              >
                次へ
                <ChevronRight className="size-4" data-icon="inline-end" />
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                次へ
                <ChevronRight className="size-4" data-icon="inline-end" />
              </Button>
            )}
          </nav>
        )}
      </div>

      {/* ===== Sidebar ===== */}
      <aside className="space-y-6">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-bold text-foreground">カテゴリ</p>
          <ul className="mt-3 space-y-1 text-sm">
            <li>
              <Link
                href="/column"
                aria-current={!activeCategory ? "page" : undefined}
                className={[
                  "flex items-center justify-between rounded-md px-2 py-1.5 transition-colors",
                  !activeCategory
                    ? "bg-brand/10 font-semibold text-brand"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                ].join(" ")}
              >
                <span>すべて</span>
                <span className="font-en text-xs">
                  {Object.values(categoryCounts).reduce((a, b) => a + b, 0)}
                </span>
              </Link>
            </li>
            {ALL_CATEGORIES.map((c) => {
              const active = activeCategory === c;
              const count = categoryCounts[c] ?? 0;
              return (
                <li key={c}>
                  <Link
                    href={`/column/${c}`}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "flex items-center justify-between rounded-md px-2 py-1.5 transition-colors",
                      active
                        ? "bg-brand/10 font-semibold text-brand"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    ].join(" ")}
                  >
                    <span>{CATEGORY_LABEL[c]}</span>
                    <span className="font-en text-xs">{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {tags.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Tag className="size-3.5 text-brand" />
              タグ
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {tags.slice(0, 30).map((t) => {
                const active = tag === t.tag;
                return (
                  <li key={t.tag}>
                    <Link
                      href={
                        active
                          ? basePath
                          : `${basePath}?tag=${encodeURIComponent(t.tag)}`
                      }
                      className={[
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                        active
                          ? "border-brand bg-brand text-brand-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground",
                      ].join(" ")}
                    >
                      #{t.tag}
                      <span className="font-en text-[10px] opacity-70">
                        {t.count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
