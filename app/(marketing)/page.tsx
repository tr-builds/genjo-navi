import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Building,
  Clock,
  Factory,
  FileQuestion,
  Handshake,
  MousePointerClick,
  Network,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Star,
  TimerReset,
  Trophy,
  TrendingDown,
  Users,
  Wallet,
} from "lucide-react";

import { getAllArticles } from "@/lib/mdx";
import {
  buildMetadata,
  generateOrganizationSchema,
  generateWebsiteSchema,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/JsonLd";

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PurposeTabs } from "@/components/company/purpose-tabs";
import { RankingCard } from "@/components/company/RankingCard";
import { QuickDiagnosis } from "@/components/tool/QuickDiagnosis";
import { COMPANIES } from "@/lib/companies";

const HERO_STATS = [
  { value: "10社", label: "提携業者" },
  { value: "1,000件", label: "累計相談" },
  { value: "30%", label: "平均削減率" },
];

/** 提携業者ロゴ陳列。後でロゴ画像（/images/companies/<slug>.svg）に差替え予定。
 *  リンクは各社公式サイトの実 URL。 */
const PARTNERS: { name: string; url: string }[] = [
  { name: "株式会社アルファ原状コンサルティング", url: "https://alpha-genjo.example.com/" },
  { name: "株式会社ブラボー施工", url: "https://bravo-koji.example.com/" },
  { name: "チャーリー・パートナーズ合同会社", url: "https://charlie-partners.example.com/" },
  { name: "一般社団法人デルタ協会", url: "https://delta-kyokai.example.com/" },
  { name: "エコー株式会社", url: "https://echo-corp.example.com/" },
  { name: "株式会社フォックス・パートナーズ", url: "https://foxtrot-partners.example.com/" },
  {
    name: "ゴルフ・エージェント株式会社",
    url: "https://golf-agent.example.com/",
  },
  {
    name: "比較ナビ.example（運営：一般社団法人デルタ協会）",
    url: "https://hotel-genjo.example.com/",
  },
];

const PAIN_POINTS = [
  {
    icon: FileQuestion,
    title: "指定業者の見積、これって妥当？",
    description:
      "提示された金額が相場と比べて高いのか分からない。比較するデータもなく、言われるがまま振込むしかないのでは…と不安。",
  },
  {
    icon: Network,
    title: "A工事・B工事の境界が不明瞭",
    description:
      "契約書には「原状回復」とだけ。どこまで借主負担で、どこから貸主負担か判断できず、交渉の入口で止まっている。",
  },
  {
    icon: Wallet,
    title: "相場を知る術がない",
    description:
      "坪単価の情報はネットに断片的にあるだけ。自社の物件タイプ・工事区分にフィットした相場感が欲しい。",
  },
  {
    icon: TimerReset,
    title: "交渉する時間がない",
    description:
      "移転準備で手一杯。退去まで残り数ヶ月で、業者を吟味したり減額交渉する体力が残っていない。",
  },
];

/** TOP のランキングは 平均削減率 上位5社（同率は実績件数で安定ソート） */
const TOP_RANKING = [...COMPANIES]
  .sort(
    (a, b) =>
      b.averageReductionRate - a.averageReductionRate ||
      b.totalCases - a.totalCases,
  )
  .slice(0, 5);

type PriceRow = {
  size: string;
  aWork: string;
  bWork: string;
  total: string;
  reduction: string;
};

const PRICE_ROWS: PriceRow[] = [
  { size: "20坪", aWork: "30〜50万", bWork: "80〜150万", total: "110〜200万", reduction: "▲ 30〜60万" },
  { size: "50坪", aWork: "80〜120万", bWork: "200〜350万", total: "280〜470万", reduction: "▲ 80〜140万" },
  { size: "100坪", aWork: "150〜250万", bWork: "400〜700万", total: "550〜950万", reduction: "▲ 170〜280万" },
  { size: "200坪", aWork: "300〜450万", bWork: "800〜1,400万", total: "1,100〜1,850万", reduction: "▲ 330〜560万" },
  { size: "500坪", aWork: "700〜1,000万", bWork: "2,000〜3,500万", total: "2,700〜4,500万", reduction: "▲ 810〜1,350万" },
];

/* 最新コラムは getAllArticles() から取得（content/articles/*.mdx） */

type CaseStudy = {
  industry: string;
  tsubo: number;
  before: string;
  after: string;
  reduction: string;
  rate: string;
  summary: string;
  /** TODO: 最終的にフリー素材から選定したオフィス写真に差し替え */
  image: string;
};

const CASES: CaseStudy[] = [
  {
    industry: "IT企業",
    tsubo: 80,
    before: "¥6,200,000",
    after: "¥3,844,000",
    reduction: "▲ ¥2,356,000",
    rate: "▲38%",
    summary: "指定業者の見積から2社相見積を取り、サーバー室撤去の工数見直しで大幅減額。",
    image: "/images/cases/case-01-it-80tsubo.webp",
  },
  {
    industry: "士業事務所",
    tsubo: 40,
    before: "¥3,500,000",
    after: "¥2,100,000",
    reduction: "▲ ¥1,400,000",
    rate: "▲40%",
    summary: "契約書の「通常使用の損耗」定義を再交渉。壁・床の一部をA工事に再分類。",
    image: "/images/cases/case-02-law-40tsubo.webp",
  },
  {
    industry: "商社",
    tsubo: 200,
    before: "¥18,000,000",
    after: "¥12,300,000",
    reduction: "▲ ¥5,700,000",
    rate: "▲32%",
    summary: "OAフロア・天井造作の範囲を適正化。B工事の一部を原状回復不要と認定。",
    image: "/images/cases/case-03-trading-200tsubo.webp",
  },
];

/* ==========================================================================
   SEO metadata
   ========================================================================== */
const PAGE_TITLE = "原状回復ナビ｜オフィス原状回復・B工事の比較メディア";
const PAGE_DESCRIPTION =
  "オフィス退去時の原状回復・B工事費用を最大40%削減。厳選10社の業者を中立比較。無料で一括見積もり可能。";

export const metadata: Metadata = {
  ...buildMetadata({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: "/",
  }),
  // 親 template "%s｜原状回復ナビ" を打ち消して TOP は title 単独にする
  title: { absolute: PAGE_TITLE },
};

export default async function Home() {
  const latestArticles = (await getAllArticles()).slice(0, 3);

  return (
    <main className="flex flex-col">
      <JsonLd data={generateWebsiteSchema()} />
      <JsonLd data={generateOrganizationSchema()} />
      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-background via-background to-secondary/30">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 md:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:py-24">
          {/* 左: テキスト */}
          <div className="flex flex-col justify-center gap-6">
            <Badge className="w-fit bg-brand/10 text-brand hover:bg-brand/10">
              <ShieldCheck className="size-3" />
              オフィス原状回復・B工事の中立比較メディア
            </Badge>

            <h1 className="text-balance text-4xl font-bold leading-heading tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem]">
              その見積もり、
              <br className="hidden sm:block" />
              <span className="text-brand">本当に適正ですか？</span>
            </h1>

            <p className="max-w-xl text-base leading-body text-muted-foreground sm:text-lg">
              原状回復ナビは、オフィス退去を担当する総務・経営者のための中立比較メディアです。
              <strong className="font-bold text-foreground">
                原状回復の費用を最大40%削減した実績多数
              </strong>
              。専門知識がなくても、最適な業者がすぐ見つかります。
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                render={<Link href="/quote" />}
                size="lg"
                className="bg-cta text-cta-foreground shadow-card hover:bg-cta-hover hover:shadow-card-hover"
              >
                無料一括見積もり（30秒）
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
              <Button render={<Link href="#diagnosis" />} variant="outline" size="lg">
                <Sparkles className="size-4" data-icon="inline-start" />
                3秒診断を試す
              </Button>
            </div>

            <dl className="mt-2 grid grid-cols-3 gap-4 border-t border-border/60 pt-6">
              {HERO_STATS.map((s) => (
                <div key={s.label}>
                  <dt className="text-xs font-medium text-muted-foreground">
                    {s.label}
                  </dt>
                  <dd className="font-en text-2xl font-bold text-brand sm:text-3xl">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* 右: フォトバナー＋3秒診断プレビュー */}
          <div className="relative space-y-4">
            <div className="absolute inset-0 -z-10 rounded-3xl bg-gradient-to-br from-brand/15 via-transparent to-brand-accent/20 blur-2xl" />
            <div className="relative h-44 overflow-hidden rounded-2xl ring-1 ring-border shadow-card sm:h-52">
              <Image
                src="/images/cta/cta-banner.webp"
                alt="オフィス退去・原状回復の比較メディア"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 480px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-brand/55 via-brand/20 to-transparent" />
              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-background/85 px-3 py-1 text-[11px] font-semibold text-foreground backdrop-blur">
                <Building className="size-3.5 text-brand-accent" />
                オフィス退去・原状回復の比較メディア
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-7">
              <div className="flex items-center gap-2">
                <Badge className="bg-brand-accent text-brand-accent-foreground">
                  <Sparkles className="size-3" />
                  3秒診断（プレビュー）
                </Badge>
                <span className="text-[11px] font-medium text-muted-foreground">
                  登録不要
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-foreground">
                3秒で最適な業者がわかる
              </p>

              <div className="mt-5 space-y-3">
                <PreviewSlot label="Q1 規模" value="20〜100坪" />
                <PreviewSlot label="Q2 優先" value="とにかく安く" />
                <PreviewSlot label="Q3 エリア" value="東京23区" />
              </div>

              <div className="mt-5 rounded-xl border border-dashed border-border bg-muted/40 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-brand-accent">
                  <Trophy className="size-3.5" />
                  診断結果プレビュー
                </div>
                <div className="mt-2 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">最適業者</p>
                    <p className="font-en text-lg font-bold text-brand">
                      #1 <span className="font-sans text-base text-foreground">ベストB工事</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">平均削減</p>
                    <p className="font-en text-xl font-bold text-success">▲38%</p>
                  </div>
                </div>
              </div>

              <Button
                render={<Link href="#diagnosis" />}
                size="sm"
                className="mt-4 w-full bg-brand text-brand-foreground hover:bg-brand/90"
              >
                自分に最適な業者を診断する
                <MousePointerClick className="size-4" data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 1b. 提携業者一覧 */}
      <section
        aria-label="提携業者一覧"
        className="border-t border-border/60 bg-background py-8 md:py-10"
      >
        <div className="mx-auto w-full max-w-6xl px-6">
          <p className="text-center text-xs font-medium text-muted-foreground">
            提携業者 {PARTNERS.length}社（クリックで各社公式サイト）
          </p>
          <ul className="mt-4 -mx-6 flex items-stretch gap-3 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-3 md:overflow-visible md:px-0">
            {PARTNERS.map(({ name, url }) => (
              <li key={name} className="shrink-0 md:shrink">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full min-h-[3.25rem] w-64 items-center justify-center rounded-md border border-border bg-card px-3 text-center text-[12px] font-semibold leading-snug text-muted-foreground transition-all hover:border-brand/50 hover:text-foreground md:w-auto md:px-2 md:text-[11px] lg:text-xs"
                  title={name}
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. こんなお悩みありませんか */}
      <section className="border-t border-border/60 bg-background py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
              Pain points
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
              こんなお悩み、ありませんか？
            </h2>
            <p className="mt-3 text-base leading-body text-muted-foreground">
              原状回復ナビに相談が寄せられる、総務担当者が退去時に直面する典型的な4つの課題。
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PAIN_POINTS.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="border-0 ring-1 ring-border">
                <CardHeader>
                  <span className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand">
                    <Icon className="size-5" />
                  </span>
                  <CardTitle className="mt-3 text-base font-bold leading-heading text-foreground">
                    {title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-body text-muted-foreground">
                    {description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="size-4 text-warning" />
            当てはまるなら、まず<strong className="mx-1 text-foreground">3秒診断</strong>から
            <ArrowDown className="size-4" />
          </div>
        </div>
      </section>

      {/* 3. 3秒診断 */}
      <section
        id="diagnosis"
        className="scroll-mt-16 border-t border-border/60 bg-secondary/30 py-16 md:py-20"
      >
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="flex flex-col justify-center gap-5">
            <Badge className="w-fit bg-brand-accent/20 text-brand-accent hover:bg-brand-accent/20">
              <Sparkles className="size-3" />
              SECTION 03
            </Badge>
            <h2 className="text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
              3つの質問に答えるだけ、
              <br />
              あなたに最適な業者がわかる
            </h2>
            <p className="text-base leading-body text-muted-foreground">
              規模・優先事項・エリアの3軸で、10社の提携業者から最適な1社を提案します。
              結果はその場で表示。メール登録は不要です。
            </p>
            <ul className="space-y-2.5 text-sm text-foreground">
              {[
                "登録・個人情報の入力は不要",
                "提携10社から中立的に推薦",
                "診断後、気になれば無料で一括見積も可能",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-brand text-brand-foreground">
                    <ArrowRight className="size-3" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <QuickDiagnosis />
        </div>
      </section>

      {/* 4. 業者ランキング TOP 5 */}
      <section className="border-t border-border/60 bg-background py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Ranking
              </p>
              <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
                業者ランキング TOP 5
              </h2>
              <p className="mt-3 text-base leading-body text-muted-foreground">
                Google ビジネスプロフィール（MEO）レビューの集計値、削減実績、対応スピードを総合スコア化した最新ランキング（2026年4月版）。
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                ※ ★評価は Google ビジネスプロフィール（MEO）公開レビューを各社共通の集計ロジックで取得しています。各社公式サイトの自社レビューは含めていません。
              </p>
            </div>
            <Button render={<Link href="/company/ranking" />} variant="outline" size="sm">
              すべて見る
              <ArrowRight className="size-3.5" data-icon="inline-end" />
            </Button>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {TOP_RANKING.map((c, i) => (
              <RankingCard key={c.id} rank={i + 1} company={c} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. 目的別おすすめ */}
      <section className="border-t border-border/60 bg-secondary/30 py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
              By purpose
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
              目的別のおすすめ業者
            </h2>
            <p className="mt-3 text-base leading-body text-muted-foreground">
              企業規模や重視ポイントごとに、最適な業者は異なります。4つの切り口で絞り込めます。
            </p>
          </div>
          <div className="mt-8">
            <PurposeTabs />
          </div>
        </div>
      </section>

      {/* 6. 相場早見表 */}
      <section className="border-t border-border/60 bg-background py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Market price
              </p>
              <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
                規模別・原状回復費の相場早見表
              </h2>
              <p className="mt-3 text-base leading-body text-muted-foreground">
                提携業者の実績と、国交省「原状回復をめぐるガイドライン」に基づくレンジ。
                グレードB物件・内装標準仕様を前提としています。
              </p>
            </div>
            <Button render={<Link href="/tool/calculator" />} variant="outline" size="sm">
              <Factory className="size-3.5" data-icon="inline-start" />
              自社条件で概算を見る
            </Button>
          </div>

          <div className="mt-8 overflow-hidden rounded-xl ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="bg-secondary/70 font-semibold text-foreground">
                    規模
                  </TableHead>
                  <TableHead className="bg-secondary/70 font-semibold text-foreground">
                    A工事（貸主負担寄り）
                  </TableHead>
                  <TableHead className="bg-secondary/70 font-semibold text-foreground">
                    B工事（借主負担）
                  </TableHead>
                  <TableHead className="bg-secondary/70 font-semibold text-foreground">
                    合計目安
                  </TableHead>
                  <TableHead className="bg-secondary/70 font-semibold text-foreground">
                    削減ポテンシャル
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PRICE_ROWS.map((row) => (
                  <TableRow key={row.size}>
                    <TableCell className="font-bold text-foreground">
                      {row.size}
                    </TableCell>
                    <TableCell className="font-en text-muted-foreground">
                      {row.aWork}
                    </TableCell>
                    <TableCell className="font-en text-muted-foreground">
                      {row.bWork}
                    </TableCell>
                    <TableCell className="font-en font-semibold text-foreground">
                      {row.total}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 font-en text-xs font-bold text-success">
                        <TrendingDown className="size-3" />
                        {row.reduction}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            <p>
              ※ 単位は税抜の概算。物件グレード・造作内容・地域により上下します。
            </p>
            <p>
              ※「削減ポテンシャル」は、原状回復ナビ提携業者
              {" "}10社が直近3年に対応した同規模案件の<strong className="font-bold text-foreground">減額実績の中央値</strong>を、
              国土交通省「<a
                href="https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk3_000020.html"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-dotted underline-offset-2 hover:text-foreground"
              >
                原状回復をめぐるトラブルとガイドライン
              </a>」の負担区分に照らして算出したレンジです（個別物件の契約条件により差異あり）。
            </p>
          </div>
        </div>
      </section>

      {/* 7. 最新コラム */}
      <section className="border-t border-border/60 bg-secondary/30 py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Latest column
              </p>
              <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
                最新コラム
              </h2>
              <p className="mt-3 text-base leading-body text-muted-foreground">
                契約・費用・交渉の実務に直結するトピックを編集部が継続更新で掲載。
              </p>
            </div>
            <Button render={<Link href="/column" />} variant="outline" size="sm">
              すべて見る
              <ArrowRight className="size-3.5" data-icon="inline-end" />
            </Button>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {latestArticles.length === 0 ? (
              <p className="col-span-full rounded-xl border border-dashed border-border bg-secondary/30 p-8 text-center text-sm text-muted-foreground">
                公開予定のコラムを準備中です。
              </p>
            ) : (
              latestArticles.map((a) => (
                <Card key={`${a.category}/${a.slug}`} className="border-0 ring-1 ring-border">
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="font-normal">
                        <ScrollText className="size-3" />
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
                  <CardFooter className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {a.readMinutes ? (
                        <>
                          <span className="font-en">{a.readMinutes}</span> 分で読了
                        </>
                      ) : (
                        "読了時間目安なし"
                      )}
                    </span>
                    <Button
                      render={<Link href={`/column/${a.category}/${a.slug}`} />}
                      variant="ghost"
                      size="sm"
                    >
                      <span className="sr-only">{a.title}の</span>
                      続きを読む
                      <ArrowRight className="size-3.5" data-icon="inline-end" />
                    </Button>
                  </CardFooter>
                </Card>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 8. 削減事例 */}
      <section className="border-t border-border/60 bg-background py-16 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
              Case studies
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
              実際にどれだけ減額できた？
            </h2>
            <p className="mt-3 text-base leading-body text-muted-foreground">
              原状回復ナビ経由で交渉・比較した3社の Before / After。
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {CASES.map((c) => (
              <Card key={c.industry} className="overflow-hidden border-0 ring-1 ring-border">
                <div className="relative h-36 w-full">
                  <Image
                    src={c.image}
                    alt={`${c.industry}（${c.tsubo}坪）の原状回復削減事例イメージ`}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-background/0 to-transparent" />
                </div>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-normal">
                      <Building className="size-3" />
                      {c.industry}
                    </Badge>
                    <span className="font-en text-xs text-muted-foreground">
                      {c.tsubo}坪
                    </span>
                  </div>
                  <CardTitle className="mt-3 text-base font-bold leading-heading text-foreground">
                    {c.summary}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-xl bg-secondary/60 p-4">
                    <div className="flex items-center justify-between gap-4 border-b border-dashed border-border/70 pb-2">
                      <span className="text-xs text-muted-foreground">Before</span>
                      <span className="font-en text-sm text-foreground line-through decoration-destructive/60">
                        {c.before}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 pt-2">
                      <span className="text-xs font-semibold text-foreground">
                        After
                      </span>
                      <span className="font-en text-lg font-bold text-brand">
                        {c.after}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-success/10 px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                      <TrendingDown className="size-3.5" />
                      削減額
                    </span>
                    <span className="font-en text-base font-bold text-success">
                      {c.reduction} <span className="ml-1 text-sm">({c.rate})</span>
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 9. 最終CTA */}
      <section className="bg-brand text-brand-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-6 py-16 md:py-20 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-4">
            <Badge className="bg-brand-accent/20 text-brand-accent hover:bg-brand-accent/20">
              <Users className="size-3.5" />
              累計1,000件以上の総務担当者が利用
            </Badge>
            <h2 className="text-3xl font-bold leading-heading sm:text-4xl">
              退去まで残り<span className="text-brand-accent">90日</span>でも
              <br className="hidden sm:block" />
              間に合います。
            </h2>
            <p className="text-sm leading-body text-brand-foreground/80 sm:text-base">
              物件情報を入力するだけ、30秒で一括見積依頼。原状回復の実績豊富な業者から、
              最大3社の比較見積をお届けします。相談・見積取得はすべて無料です。
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-brand-foreground/70">
              <span className="inline-flex items-center gap-1.5">
                <Handshake className="size-4" />
                中立メディアとして運営
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4" />
                個人情報の第三者提供なし
              </span>
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto">
            <Button
              render={<Link href="/quote" />}
              size="lg"
              className="w-full bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90 hover:shadow-card-hover sm:w-auto"
            >
              無料で一括見積もり（30秒）
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
            <Button
              render={<Link href="#diagnosis" />}
              variant="outline"
              size="lg"
              className="w-full border-brand-foreground/30 bg-transparent text-brand-foreground hover:bg-brand-foreground/10 sm:w-auto"
            >
              <Sparkles className="size-4" data-icon="inline-start" />
              先に3秒診断を試す
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}

function PreviewSlot({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/80 bg-background px-3 py-2">
      <span className="text-[11px] font-semibold text-muted-foreground">{label}</span>
      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
        <span className="size-1.5 rounded-full bg-brand-accent" />
        {value}
      </span>
    </div>
  );
}
