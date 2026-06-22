import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  RefreshCw,
  Sparkles,
  Tag,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ArticleShare } from "@/components/article/article-share";
import { ArticleToc } from "@/components/article/article-toc";
import { Breadcrumb } from "@/components/shared/Breadcrumb";
import { JsonLd } from "@/components/shared/JsonLd";
import { COMPANIES } from "@/lib/companies";
import {
  ALL_CATEGORIES,
  CATEGORY_LABEL,
  extractToc,
  getAllArticles,
  getArticle,
  type ArticleCategory,
} from "@/lib/mdx";
import {
  SITE_URL,
  buildMetadata,
  generateArticleSchema,
  generateBreadcrumbSchema,
  generateFAQSchema,
} from "@/lib/seo";

/* ==========================================================================
   ロゴ代替（業者カード用）
   ========================================================================== */
const LOGO_PALETTE = [
  "#1e3a5f", "#ea580c", "#059669", "#7c3aed", "#dc2626",
  "#0891b2", "#0ea5e9", "#f59e0b", "#475569", "#be185d",
];
function logoBgFromId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return LOGO_PALETTE[Math.abs(h) % LOGO_PALETTE.length];
}

/* ==========================================================================
   Static params - 全記事の URL を build 時に列挙
   ========================================================================== */
export async function generateStaticParams() {
  const all = await getAllArticles();
  return all.map((a) => ({ category: a.category, slug: a.slug }));
}

/* ==========================================================================
   Metadata
   ========================================================================== */
type Params = Promise<{ category: string; slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { category, slug } = await params;
  if (!isValidCategory(category)) return {};
  const article = await getArticle(category, slug);
  if (!article) return {};
  return buildMetadata({
    title: article.meta.title,
    description: article.meta.description,
    path: `/column/${category}/${slug}`,
    ogImage: article.meta.ogImage ?? undefined,
    type: "article",
    publishedTime: article.meta.publishedAt,
    modifiedTime: article.meta.updatedAt,
  });
}

function isValidCategory(s: string): s is ArticleCategory {
  return (ALL_CATEGORIES as string[]).includes(s);
}

/* ==========================================================================
   Page
   ========================================================================== */
export default async function ColumnArticlePage({
  params,
}: {
  params: Params;
}) {
  const { category, slug } = await params;
  if (!isValidCategory(category)) notFound();
  const article = await getArticle(category, slug);
  if (!article) notFound();

  const { meta, source } = article;
  const { toc, idMap } = extractToc(source);
  const canonical = `${SITE_URL}/column/${category}/${slug}`;

  // 関連記事: 同カテゴリで自身を除いた最新3件
  const all = await getAllArticles();
  const related = all
    .filter((a) => a.category === category && a.slug !== slug)
    .slice(0, 3);

  // 推奨業者: frontmatter relatedCompanies の slug を COMPANIES と照合
  const recommended = (meta.relatedCompanies ?? [])
    .map((s) => COMPANIES.find((c) => c.slug === s))
    .filter((c): c is (typeof COMPANIES)[number] => Boolean(c));

  const mdxComponents = makeMdxComponents(idMap);

  return (
    <>
      <JsonLd data={generateArticleSchema({ meta, url: canonical })} />
      <JsonLd data={generateFAQSchema(meta.faq)} />
      <JsonLd
        data={generateBreadcrumbSchema([
          { name: "TOP", url: SITE_URL },
          { name: "コラム", url: `${SITE_URL}/column` },
          { name: meta.categoryLabel, url: `${SITE_URL}/column/${category}` },
          { name: meta.title, url: canonical },
        ])}
      />

      <article>
        {/* Breadcrumb */}
        <nav
          aria-label="パンくずリスト"
          className="mx-auto w-full max-w-6xl px-6 pt-6 text-xs text-muted-foreground"
        >
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link href="/" className="hover:text-foreground">TOP</Link></li>
            <ChevronRight className="size-3" />
            <li><Link href="/column" className="hover:text-foreground">コラム</Link></li>
            <ChevronRight className="size-3" />
            <li>
              <Link href={`/column/${category}`} className="hover:text-foreground">
                {meta.categoryLabel}
              </Link>
            </li>
            <ChevronRight className="size-3" />
            <li className="max-w-[60vw] truncate text-foreground" aria-current="page">
              {meta.title}
            </li>
          </ol>
        </nav>

        {/* Hero */}
        <header className="mx-auto w-full max-w-6xl px-6 pt-6 pb-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
              <Tag className="size-3" />
              {meta.categoryLabel}
            </Badge>
            {meta.tags?.slice(0, 3).map((t) => (
              <Link
                key={t}
                href={`/column?tag=${encodeURIComponent(t)}`}
                className="text-xs text-muted-foreground hover:text-brand"
              >
                <Badge variant="secondary" className="font-normal">#{t}</Badge>
              </Link>
            ))}
          </div>

          <h1 className="mt-4 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem]">
            {meta.title}
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-body text-muted-foreground">
            {meta.description}
          </p>

          <dl className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              <dt>公開</dt>
              <dd className="font-en font-semibold text-foreground">{meta.publishedAt}</dd>
            </div>
            {meta.updatedAt && (
              <div className="flex items-center gap-1.5">
                <RefreshCw className="size-3.5" />
                <dt>更新</dt>
                <dd className="font-en font-semibold text-foreground">{meta.updatedAt}</dd>
              </div>
            )}
            {meta.readMinutes && (
              <div className="flex items-center gap-1.5">
                <Clock className="size-3.5" />
                <dt>読了</dt>
                <dd className="font-en font-semibold text-foreground">{meta.readMinutes}分</dd>
              </div>
            )}
          </dl>

          {/* Eyecatch */}
          <div
            aria-hidden
            className="relative mt-8 aspect-[16/7] w-full overflow-hidden rounded-2xl ring-1 ring-border"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-brand via-brand/90 to-brand-accent/80" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.18),transparent_60%)]" />
            <div className="relative flex h-full items-end px-8 py-6 sm:px-12">
              <p className="text-brand-foreground/90 text-sm sm:text-base">
                {meta.categoryLabel} ／ {meta.publishedAt}
              </p>
            </div>
          </div>
        </header>


        {/* TOC + Body */}
        <div className="mx-auto mt-10 grid w-full max-w-6xl gap-10 px-6 lg:grid-cols-[1fr_260px] lg:gap-14">
          <div className="min-w-0">
            {/* SP TOC */}
            {toc.length > 0 && (
              <details className="mb-8 rounded-2xl border border-border bg-card p-4 lg:hidden">
                <summary className="flex cursor-pointer items-center justify-between text-sm font-bold text-foreground">
                  <span className="flex items-center gap-2">
                    <BookOpen className="size-4 text-brand" />
                    目次
                  </span>
                  <ChevronRight className="size-4 transition-transform [details[open]_&]:rotate-90" />
                </summary>
                <div className="mt-3">
                  <ArticleToc items={toc} title="" />
                </div>
              </details>
            )}

            <div className="mb-8">
              <ArticleShare url={canonical} title={meta.title} />
            </div>

            {/* Article body — MDX */}
            <div className="article-prose max-w-prose space-y-6 text-foreground">
              <MDXRemote
                source={source}
                components={mdxComponents}
                options={{
                  mdxOptions: {
                    remarkPlugins: [remarkGfm],
                    rehypePlugins: [rehypeSlug],
                  },
                }}
              />
            </div>

            {/* FAQ from frontmatter */}
            {meta.faq && meta.faq.length > 0 && (
              <section className="mt-12">
                <Separator className="mb-8" />
                <h2 className="text-2xl font-bold leading-heading tracking-tight text-foreground sm:text-[1.75rem]">
                  よくあるご質問（FAQ）
                </h2>
                <Accordion
                  multiple={false}
                  className="mt-5 divide-y divide-border rounded-xl ring-1 ring-border"
                >
                  {meta.faq.map((f, i) => (
                    <AccordionItem
                      key={f.q}
                      value={`faq-${i}`}
                      className="border-none px-5"
                    >
                      <AccordionTrigger className="py-4 text-left text-sm font-semibold text-foreground">
                        <span className="flex items-start gap-3">
                          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand text-brand-foreground font-en text-xs font-bold">
                            Q{i + 1}
                          </span>
                          <span>{f.q}</span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pb-4 pl-9 pr-1 text-sm leading-body text-muted-foreground">
                        {f.a}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            )}

            {/* Share bottom */}
            <div className="mt-10">
              <ArticleShare url={canonical} title={meta.title} />
            </div>
          </div>

          {/* TOC sidebar (PC) */}
          {toc.length > 0 && (
            <aside className="hidden lg:block">
              <div className="sticky top-20">
                <ArticleToc items={toc} />
              </div>
            </aside>
          )}
        </div>

        {/* Related articles */}
        {related.length > 0 && (
          <section className="mt-14 border-t border-border/60 bg-secondary/30 py-14">
            <div className="mx-auto w-full max-w-6xl px-6">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Related articles
              </p>
              <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
                関連記事
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {related.map((r) => (
                  <Card key={r.slug} className="border-0 ring-1 ring-border">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-normal">
                          <FileText className="size-3" />
                          {r.categoryLabel}
                        </Badge>
                        <span className="font-en text-xs text-muted-foreground">
                          {r.publishedAt}
                        </span>
                      </div>
                      <CardTitle className="mt-2 text-base font-bold leading-heading text-foreground">
                        <Link
                          href={`/column/${r.category}/${r.slug}`}
                          className="transition-colors hover:text-brand"
                        >
                          {r.title}
                        </Link>
                      </CardTitle>
                      <CardDescription className="text-sm leading-body text-muted-foreground">
                        {r.description}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter>
                      <Button
                        render={<Link href={`/column/${r.category}/${r.slug}`} />}
                        variant="ghost"
                        size="sm"
                      >
                        続きを読む
                        <ArrowRight className="size-3.5" data-icon="inline-end" />
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Recommended companies */}
        {recommended.length > 0 && (
          <section className="border-t border-border/60 bg-background py-14">
            <div className="mx-auto w-full max-w-6xl px-6">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Recommended
              </p>
              <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
                この記事に関連する、おすすめ業者
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {recommended.map((c) => (
                  <Card key={c.slug} className="border-0 ring-1 ring-border">
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="grid size-11 shrink-0 place-items-center rounded-lg text-base font-bold text-white"
                          style={{ backgroundColor: logoBgFromId(c.id) }}
                        >
                          {c.name[0]}
                        </span>
                        <div>
                          <CardTitle className="text-base font-bold leading-heading text-foreground">
                            {c.name}
                          </CardTitle>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            評価 <span className="font-en font-semibold text-foreground">
                              {c.rating.toFixed(1)}
                            </span>
                            ・<span className="font-en">{c.totalCases.toLocaleString()}</span>件
                          </p>
                        </div>
                      </div>
                      <CardDescription className="mt-2 text-sm leading-body text-muted-foreground">
                        {c.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-lg bg-secondary/60 p-3 text-xs">
                        <p className="text-muted-foreground">平均削減率</p>
                        <p className="mt-0.5 font-en text-base font-bold text-success">
                          平均{c.averageReductionRate}%
                        </p>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button
                        render={<Link href={`/company/${c.slug}`} />}
                        variant="outline"
                        size="sm"
                        className="w-full"
                      >
                        詳細を見る
                        <ArrowRight className="size-3.5" data-icon="inline-end" />
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Bottom CTA */}
        <section className="bg-brand text-brand-foreground">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-6 py-14 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <Badge className="bg-brand-accent/20 text-brand-accent hover:bg-brand-accent/20">
                <Sparkles className="size-3.5" />
                記事を読んだら実行へ
              </Badge>
              <h2 className="text-2xl font-bold leading-heading sm:text-3xl">
                自社の原状回復費、実際にどれだけ下げられる？
              </h2>
              <p className="text-sm leading-body text-brand-foreground/85 sm:text-base">
                物件情報を入力するだけ、30秒で提携10社から最大3社の一括見積をお届けします。相談・見積取得はすべて無料です。
              </p>
            </div>
            <Button
              render={<Link href="/quote" />}
              size="lg"
              className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
            >
              無料で一括見積もり（30秒）
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
          </div>
        </section>
      </article>
    </>
  );
}

/* ==========================================================================
   MDX components — h2/h3 に id 付与、本文の見出し・段落をブランドに合わせて装飾
   ========================================================================== */
import type { ComponentProps } from "react";

function makeMdxComponents(idMap: Map<string, string>) {
  return {
    h2: ({ children, ...props }: ComponentProps<"h2">) => {
      const id = typeof children === "string" ? idMap.get(children) : undefined;
      return (
        <h2
          id={id}
          className="mt-12 scroll-mt-20 border-l-4 border-brand-accent pl-4 text-2xl font-bold leading-heading tracking-tight text-foreground sm:text-[1.75rem]"
          {...props}
        >
          {children}
        </h2>
      );
    },
    h3: ({ children, ...props }: ComponentProps<"h3">) => {
      const id = typeof children === "string" ? idMap.get(children) : undefined;
      return (
        <h3
          id={id}
          className="mt-8 scroll-mt-20 text-lg font-bold leading-heading text-foreground sm:text-xl"
          {...props}
        >
          {children}
        </h3>
      );
    },
    p: (props: ComponentProps<"p">) => (
      <p className="text-base leading-body text-foreground" {...props} />
    ),
    ul: (props: ComponentProps<"ul">) => (
      <ul className="my-4 list-disc space-y-2 pl-6 text-foreground marker:text-brand" {...props} />
    ),
    ol: (props: ComponentProps<"ol">) => (
      <ol className="my-4 list-decimal space-y-2 pl-6 text-foreground marker:text-brand marker:font-bold" {...props} />
    ),
    li: (props: ComponentProps<"li">) => (
      <li className="leading-body" {...props} />
    ),
    blockquote: (props: ComponentProps<"blockquote">) => (
      <blockquote
        className="my-6 rounded-xl border-l-4 border-brand bg-secondary/50 p-5 text-sm leading-body text-foreground"
        {...props}
      />
    ),
    a: ({ href = "#", ...props }: ComponentProps<"a">) => (
      <Link
        href={href}
        className="text-brand underline underline-offset-2 hover:text-brand-accent"
        {...props}
      />
    ),
    strong: (props: ComponentProps<"strong">) => (
      <strong className="font-bold text-foreground" {...props} />
    ),
    table: (props: ComponentProps<"table">) => (
      <div className="my-6 overflow-x-auto rounded-xl ring-1 ring-border">
        <table className="w-full text-sm" {...props} />
      </div>
    ),
    thead: (props: ComponentProps<"thead">) => (
      <thead className="bg-secondary/70 text-left" {...props} />
    ),
    th: (props: ComponentProps<"th">) => (
      <th className="px-4 py-2.5 text-xs font-bold text-foreground" {...props} />
    ),
    td: (props: ComponentProps<"td">) => (
      <td className="border-t border-border px-4 py-2.5 align-top text-sm text-foreground" {...props} />
    ),
    code: (props: ComponentProps<"code">) => (
      <code
        className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
        {...props}
      />
    ),
    hr: (props: ComponentProps<"hr">) => (
      <hr className="my-10 border-border" {...props} />
    ),
  };
}
