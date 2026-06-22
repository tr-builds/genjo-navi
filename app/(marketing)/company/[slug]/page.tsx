import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  ArrowUpRight,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Sparkles,
  Star,
  Tag,
  TrendingDown,
  Users,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { RatingRadar } from "@/components/company/RatingRadar";
import { JsonLd } from "@/components/shared/JsonLd";
import { COMPANIES, getCompanyBySlug } from "@/lib/companies";
import {
  getAllCompanyReviewSlugs,
  getCompanyReview,
} from "@/lib/company-mdx";
import {
  SITE_URL,
  buildMetadata,
  generateBreadcrumbSchema,
  generateReviewSchema,
} from "@/lib/seo";
import type { ComponentProps } from "react";
import type { Company } from "@/types";

/* ロゴ代替（ComparisonTable と同パターン） */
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
   Static params — レビュー MDX が存在する slug のみ SSG。
   その他の slug は notFound にする。
   ========================================================================== */
export async function generateStaticParams() {
  const slugs = await getAllCompanyReviewSlugs();
  return slugs.map((slug) => ({ slug }));
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) return {};
  const review = await getCompanyReview(slug);
  const title = `${company.name}の評判・料金・実績｜業者レビュー`;
  const description =
    review?.ogTagline ?? company.description.slice(0, 110);

  return buildMetadata({
    title,
    description,
    path: `/company/${slug}`,
    type: "article",
  });
}

/* ==========================================================================
   Page
   ========================================================================== */
export default async function CompanyDetailPage({
  params,
}: {
  params: Params;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) notFound();

  const review = await getCompanyReview(slug);
  // レビュー MDX が無い slug は generateStaticParams から除外しているが、
  // 防御的に notFound へ。
  if (!review) notFound();

  const canonical = `${SITE_URL}/company/${slug}`;
  const logoBg = logoBgFromId(company.id);

  // 同カテゴリ（同 pricingModel）から自社を除いた最大3社
  const related = COMPANIES.filter(
    (c) => c.pricingModel === company.pricingModel && c.slug !== slug,
  )
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 3);

  return (
    <>
      <JsonLd data={generateReviewSchema(company, review)} />
      <JsonLd
        data={generateBreadcrumbSchema([
          { name: "TOP", url: SITE_URL },
          { name: "業者比較", url: `${SITE_URL}/company` },
          { name: company.name, url: canonical },
        ])}
      />

      <article>
        {/* Breadcrumb */}
        <nav
          aria-label="パンくずリスト"
          className="mx-auto w-full max-w-6xl px-6 pt-6 text-xs text-muted-foreground"
        >
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="hover:text-foreground">
                TOP
              </Link>
            </li>
            <ChevronRight className="size-3" />
            <li>
              <Link href="/company" className="hover:text-foreground">
                業者比較
              </Link>
            </li>
            <ChevronRight className="size-3" />
            <li
              className="max-w-[60vw] truncate text-foreground"
              aria-current="page"
            >
              {company.name}
            </li>
          </ol>
        </nav>

        {/* ===== 1. Hero ===== */}
        <header className="mx-auto w-full max-w-6xl px-6 pt-6 pb-10">
          <div className="grid gap-6 md:grid-cols-[auto_1fr_auto] md:items-center">
            <span
              aria-hidden
              className="grid size-20 shrink-0 place-items-center rounded-xl text-2xl font-bold text-white shadow-card"
              style={{ backgroundColor: logoBg }}
            >
              {company.name[0]}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
                  <Tag className="size-3" />
                  {company.pricingModel}
                </Badge>
                {company.areas.map((a) => (
                  <Badge key={a} variant="secondary" className="font-normal">
                    {a}
                  </Badge>
                ))}
              </div>
              <h1 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
                {company.name}
              </h1>
              {review.ogTagline && (
                <p className="mt-2 text-base leading-body text-muted-foreground">
                  {review.ogTagline}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <RatingStars rating={company.rating} />
                <span className="font-en text-sm text-muted-foreground">
                  累計
                  <span className="mx-1 text-base font-bold text-foreground">
                    {company.totalCases.toLocaleString()}
                  </span>
                  件の対応実績
                </span>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                ※ ★評価は Google ビジネスプロフィール（MEO）公開レビューの集計値です。自社サイト掲載のレビューは含めていません。
              </p>
            </div>
            <div className="flex flex-col gap-2 md:items-end">
              <Button
                render={<Link href="/quote" />}
                size="lg"
                className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
              >
                無料で一括見積もり
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
              <Button
                render={
                  <a
                    href={company.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                variant="outline"
                size="sm"
              >
                公式サイト
                <ExternalLink className="size-3.5" data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </header>

        {/* ===== 2. Summary card ===== */}
        <section className="mx-auto w-full max-w-6xl px-6">
          <Card className="border-0 ring-1 ring-border">
            <CardContent className="grid gap-5 py-6 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryItem
                icon={<Wallet className="size-4 text-brand" />}
                label="料金"
                value={company.pricingDetail}
                sub={company.pricingModel}
              />
              <SummaryItem
                icon={<TrendingDown className="size-4 text-success" />}
                label="平均削減率"
                value={
                  <>
                    平均
                    <span className="font-en text-2xl">
                      {company.averageReductionRate}
                    </span>
                    %
                  </>
                }
                valueClassName="text-success"
                sub="提携実績ベース"
              />
              <SummaryItem
                icon={<Users className="size-4 text-brand" />}
                label="対応規模"
                value={company.scales.join(" / ")}
                sub={`${company.scales.length}カテゴリ対応`}
              />
              <SummaryItem
                icon={<BadgeCheck className="size-4 text-brand-accent" />}
                label="累計実績"
                value={
                  <>
                    <span className="font-en text-2xl">
                      {company.totalCases.toLocaleString()}
                    </span>
                    件
                  </>
                }
                sub="案件単位"
              />
            </CardContent>
          </Card>
        </section>

        {/* ===== 3. Strengths ===== */}
        <section className="mx-auto mt-14 w-full max-w-6xl px-6">
          <SectionEyebrow>Strengths</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            {company.name}の強み
          </h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {company.strengths.map((s) => (
              <li
                key={s}
                className="flex gap-3 rounded-xl border-0 bg-success/5 p-4 ring-1 ring-success/20"
              >
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
                <p className="text-sm leading-body text-foreground">{s}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ===== 4. Weaknesses（中立性のため必ず記載） ===== */}
        <section className="mx-auto mt-14 w-full max-w-6xl px-6">
          <SectionEyebrow>Weaknesses</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            留意点・苦手領域
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            中立性確保のため、依頼前に把握すべき短所も明記しています。
          </p>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {company.weaknesses.map((w) => (
              <li
                key={w}
                className="flex gap-3 rounded-xl border-0 bg-destructive/5 p-4 ring-1 ring-destructive/20"
              >
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <p className="text-sm leading-body text-foreground">{w}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ===== 5. Pricing detail + 6. Radar ===== */}
        <section className="mx-auto mt-14 w-full max-w-6xl px-6">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
            <div className="min-w-0">
              <SectionEyebrow>Pricing & review</SectionEyebrow>
              <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
                料金体系と編集部レビュー
              </h2>
              <div className="article-prose mt-6 max-w-prose space-y-6 text-foreground">
                <MDXRemote
                  source={review.source}
                  components={mdxComponents}
                  options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
                />
              </div>
            </div>
            <aside>
              <Card className="border-0 ring-1 ring-border">
                <CardHeader>
                  <CardTitle className="text-base font-bold leading-heading">
                    編集部 評価レーダー
                  </CardTitle>
                  <CardDescription className="text-xs">
                    総合
                    <span className="ml-1 font-en text-base font-bold text-brand-accent">
                      {company.rating.toFixed(1)}
                    </span>
                    <span className="ml-0.5 text-muted-foreground">/ 5</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <RatingRadar detail={review.ratingDetail} />
                </CardContent>
              </Card>
            </aside>
          </div>
        </section>

        {/* ===== 7. Cases ===== */}
        {review.cases.length > 0 && (
          <section className="mx-auto mt-14 w-full max-w-6xl px-6">
            <SectionEyebrow>Case studies</SectionEyebrow>
            <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
              削減事例
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              編集部が把握している、{company.name}の代表的な実績ケース。
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {review.cases.map((c, i) => (
                <Card key={i} className="border-0 ring-1 ring-border">
                  <CardHeader>
                    <Badge className="w-fit bg-success/15 text-success hover:bg-success/15">
                      <TrendingDown className="size-3" />
                      Case {i + 1}
                    </Badge>
                    <CardTitle className="mt-2 text-base font-bold leading-heading">
                      {c.title}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {c.scale}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded-lg bg-secondary/50 p-3 text-xs">
                      <p className="text-muted-foreground">削減実績</p>
                      <p className="mt-1 font-bold text-success">{c.reduction}</p>
                    </div>
                    <p className="text-sm leading-body text-foreground">
                      {c.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* ===== 8. Recommended for ===== */}
        {review.recommendedFor.length > 0 && (
          <section className="mx-auto mt-14 w-full max-w-6xl px-6">
            <SectionEyebrow>Best fit</SectionEyebrow>
            <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
              こんな会社におすすめ
            </h2>
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {review.recommendedFor.map((r) => (
                <li
                  key={r}
                  className="flex gap-3 rounded-xl border-0 bg-brand/5 p-4 ring-1 ring-brand/20"
                >
                  <Sparkles className="mt-0.5 size-5 shrink-0 text-brand" />
                  <p className="text-sm leading-body text-foreground">{r}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ===== 9. Related companies ===== */}
        {related.length > 0 && (
          <section className="mt-14 border-t border-border/60 bg-secondary/30 py-14">
            <div className="mx-auto w-full max-w-6xl px-6">
              <SectionEyebrow>Same category</SectionEyebrow>
              <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
                同じ「{company.pricingModel}」の他社比較
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {related.map((r) => (
                  <RelatedCompanyCard key={r.slug} company={r} />
                ))}
              </div>
              <div className="mt-6">
                <Button
                  render={<Link href="/company" />}
                  variant="outline"
                  size="sm"
                >
                  業者比較ページに戻る
                  <ArrowRight className="size-3.5" data-icon="inline-end" />
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* ===== 10. Bottom CTA ===== */}
        <section className="bg-brand text-brand-foreground">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-6 py-14 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <Badge className="bg-brand-accent/20 text-brand-accent hover:bg-brand-accent/20">
                <Sparkles className="size-3.5" />
                {company.name}にも一括見積依頼可能
              </Badge>
              <h2 className="text-2xl font-bold leading-heading sm:text-3xl">
                {company.name}を含む最大3社の見積を、30秒で。
              </h2>
              <p className="text-sm leading-body text-brand-foreground/85 sm:text-base">
                物件情報を入力するだけ。提携10社から条件に合う3社を編集部が選定し、無料で見積をお届けします。
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                render={<Link href="/quote" />}
                size="lg"
                className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
              >
                無料で一括見積もり（30秒）
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
              <Button
                render={
                  <a
                    href={company.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                variant="outline"
                size="lg"
                className="border-brand-foreground/30 bg-transparent text-brand-foreground hover:bg-brand-foreground/10"
              >
                {company.name} 公式サイト
                <ArrowUpRight className="size-4" data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </section>
      </article>
    </>
  );
}

/* ==========================================================================
   小コンポーネント
   ========================================================================== */
function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
      {children}
    </p>
  );
}

function RatingStars({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`評価 ${rating.toFixed(1)} / 5`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={
            i < full
              ? "size-4 fill-brand-accent text-brand-accent"
              : "size-4 text-border"
          }
        />
      ))}
      <span className="ml-1 font-en text-base font-bold text-foreground">
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

function SummaryItem({
  icon,
  label,
  value,
  valueClassName,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  valueClassName?: string;
  sub?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        {icon}
        {label}
      </div>
      <p
        className={`mt-1 text-base font-bold leading-heading text-foreground ${valueClassName ?? ""}`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function RelatedCompanyCard({ company }: { company: Company }) {
  const bg = logoBgFromId(company.id);
  return (
    <Card className="border-0 ring-1 ring-border">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-lg text-base font-bold text-white"
            style={{ backgroundColor: bg }}
          >
            {company.name[0]}
          </span>
          <div className="min-w-0">
            <CardTitle className="text-base font-bold leading-heading text-foreground">
              {company.name}
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              評価
              <span className="mx-1 font-en font-semibold text-foreground">
                {company.rating.toFixed(1)}
              </span>
              ・平均
              <span className="mx-1 font-en font-semibold text-success">
                {company.averageReductionRate}%
              </span>
              削減
            </p>
          </div>
        </div>
        <CardDescription className="mt-3 line-clamp-3 text-sm leading-body text-muted-foreground">
          {company.description}
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button
          render={<Link href={`/company/${company.slug}`} />}
          variant="outline"
          size="sm"
          className="w-full"
        >
          詳細を見る
          <ArrowRight className="size-3.5" data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ==========================================================================
   MDX components — 列に挟む見出しは小ぶりに
   ========================================================================== */
const mdxComponents = {
  h2: (props: ComponentProps<"h2">) => (
    <h2
      className="mt-10 border-l-4 border-brand-accent pl-4 text-xl font-bold leading-heading tracking-tight text-foreground"
      {...props}
    />
  ),
  h3: (props: ComponentProps<"h3">) => (
    <h3
      className="mt-6 text-base font-bold leading-heading text-foreground"
      {...props}
    />
  ),
  p: (props: ComponentProps<"p">) => (
    <p className="text-sm leading-body text-foreground" {...props} />
  ),
  ul: (props: ComponentProps<"ul">) => (
    <ul
      className="my-3 list-disc space-y-1.5 pl-6 text-sm marker:text-brand"
      {...props}
    />
  ),
  ol: (props: ComponentProps<"ol">) => (
    <ol
      className="my-3 list-decimal space-y-1.5 pl-6 text-sm marker:text-brand marker:font-bold"
      {...props}
    />
  ),
  strong: (props: ComponentProps<"strong">) => (
    <strong className="font-bold text-foreground" {...props} />
  ),
  a: ({ href = "#", ...props }: ComponentProps<"a">) => (
    <Link
      href={href}
      className="text-brand underline underline-offset-2 hover:text-brand-accent"
      {...props}
    />
  ),
  hr: (props: ComponentProps<"hr">) => (
    <hr className="my-8 border-border" {...props} />
  ),
};
