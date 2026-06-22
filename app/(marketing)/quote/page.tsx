import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  PhoneOff,
  Quote,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wallet,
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
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { QuoteForm } from "@/components/form/QuoteForm";
import { COMPANIES } from "@/lib/companies";

const SITE_URL = "https://genjo-navi.jp";

export const metadata: Metadata = {
  title: "無料一括見積もり｜30秒で完了・最大3社の比較見積",
  description:
    "オフィス原状回復・B工事の一括見積もり依頼フォーム。30秒の入力で提携10社から条件に合う最大3社の比較見積をお届けします。相談・見積取得はすべて無料です。",
  alternates: { canonical: `${SITE_URL}/quote` },
};

/* ロゴ代替（detail page 等と同パターン） */
const LOGO_PALETTE = [
  "#1e3a5f", "#ea580c", "#059669", "#7c3aed", "#dc2626",
  "#0891b2", "#0ea5e9", "#f59e0b", "#475569", "#be185d",
];
function logoBgFromId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return LOGO_PALETTE[Math.abs(h) % LOGO_PALETTE.length];
}

type SearchParams = Promise<{ c?: string }>;

export default async function QuotePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { c } = await searchParams;
  const slugsRaw = c ? c.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const knownSlugs = new Set(COMPANIES.map((co) => co.slug));
  const preselectedCompanies = slugsRaw.filter((s) => knownSlugs.has(s));

  return (
    <>
      {/* ===== 1. Hero ===== */}
      <section className="relative overflow-hidden border-t border-border/60 bg-brand text-brand-foreground">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(245,158,11,0.18),transparent_55%),radial-gradient(circle_at_80%_30%,rgba(255,255,255,0.08),transparent_50%)]"
        />
        <div className="relative mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
          <Badge className="bg-brand-accent/20 text-brand-accent hover:bg-brand-accent/20">
            <Sparkles className="size-3.5" />
            完全無料・30秒で送信
          </Badge>
          <h1 className="mt-5 text-3xl font-bold leading-heading tracking-tight sm:text-4xl lg:text-[2.75rem]">
            30秒で完了！
            <br className="sm:hidden" />
            無料で複数社の見積もりを比較
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-body text-brand-foreground/85 sm:text-lg">
            原状回復・B工事の実績豊富な提携
            <span className="mx-1 font-en font-bold text-brand-accent">
              {COMPANIES.length}
            </span>
            社から、編集部が条件に合う最大3社をマッチング。相談・見積取得はすべて無料です。
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              render={<a href="#quote-form" />}
              size="lg"
              className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
            >
              今すぐ無料で見積依頼
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
            <Button
              render={<Link href="/company" />}
              variant="outline"
              size="lg"
              className="border-brand-foreground/30 bg-transparent text-brand-foreground hover:bg-brand-foreground/10"
            >
              先に業者比較を見る
            </Button>
          </div>

          <ul className="mt-8 grid gap-2 text-sm sm:grid-cols-3">
            <HeroCheck text="中立メディアとして運営" />
            <HeroCheck text="個人情報の第三者提供なし" />
            <HeroCheck text="1営業日以内に担当者から返信" />
          </ul>
        </div>
      </section>

      {/* ===== 2. 利用の流れ ===== */}
      <section className="bg-background py-14 md:py-16">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionEyebrow>How it works</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            ご利用の流れ — たった3ステップ
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            申込から見積受領まで、最短で1営業日。
          </p>

          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            <StepCard
              step={1}
              icon={<ClipboardList className="size-6" />}
              title="物件情報を入力"
              body="所在地・規模・退去予定日など、必要最小限の情報のみ。30秒で完了します。"
              meta="所要 30秒"
            />
            <StepCard
              step={2}
              icon={<Users className="size-6" />}
              title="編集部が3社を選定"
              body="提携10社の中から、物件規模・対応エリア・工事区分が条件に合う最大3社を編集部が無料でマッチング。"
              meta="自動マッチング"
            />
            <StepCard
              step={3}
              icon={<Send className="size-6" />}
              title="比較見積をメールで受領"
              body="各社から、お客様のメールアドレス宛に直接見積をお送りします。比較・検討は自由なペースで。"
              meta="1営業日以内"
              isLast
            />
          </ol>
        </div>
      </section>

      {/* ===== 3. メリット ===== */}
      <section className="border-t border-border/60 bg-secondary/30 py-14 md:py-16">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionEyebrow>Why genjo-navi</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            原状回復ナビで見積依頼するメリット
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <BenefitCard
              icon={<Wallet className="size-5 text-brand" />}
              title="完全無料"
              body="お客様からの料金は一切いただきません。広告掲載料を提携業者から受領するメディア型モデルです。"
            />
            <BenefitCard
              icon={<ShieldCheck className="size-5 text-brand" />}
              title="中立的な業者選定"
              body="編集部が業者を独自に審査・評価。一社に偏ることなく、物件条件に合う候補を選びます。"
            />
            <BenefitCard
              icon={<BadgeCheck className="size-5 text-brand" />}
              title="相見積で適正価格"
              body={`提携${COMPANIES.length}社からの相見積で、貸主指定業者の見積額の妥当性を数字で確認できます。`}
            />
            <BenefitCard
              icon={<PhoneOff className="size-5 text-brand" />}
              title="しつこい営業なし"
              body="ご依頼後の連絡は、見積をお送りした業者からのみ。原状回復ナビ側からの営業電話・DM配信は一切ありません。"
            />
          </div>
        </div>
      </section>

      {/* ===== 4. 提携業者ロゴ ===== */}
      <section className="bg-background py-14">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionEyebrow>Partners</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            実績豊富な提携
            <span className="mx-1 font-en">{COMPANIES.length}</span>
            社のネットワーク
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            原状回復コンサル・B工事専業・自社施工会社など、特性の異なる業者を網羅。物件条件に合う最適な3社をご提案します。
          </p>
          <div className="-mx-6 mt-8 overflow-x-auto px-6">
            <ul className="flex min-w-max items-stretch gap-3">
              {COMPANIES.map((co) => (
                <li key={co.slug}>
                  <Link
                    href={`/company/${co.slug}`}
                    className="group flex h-full w-44 flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-brand/40 hover:bg-secondary/30"
                  >
                    <span
                      aria-hidden
                      className="grid size-10 place-items-center rounded-lg text-base font-bold text-white"
                      style={{ backgroundColor: logoBgFromId(co.id) }}
                    >
                      {co.name[0]}
                    </span>
                    <span className="text-sm font-bold leading-tight text-foreground transition-colors group-hover:text-brand">
                      {co.name}
                    </span>
                    <span className="font-en text-[10px] uppercase tracking-wider text-muted-foreground">
                      {co.pricingModel} ・ 平均{co.averageReductionRate}%減
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            ← 横スクロールで全社表示。各社のレビューページは社名タップで遷移できます。
          </p>
        </div>
      </section>

      {/* ===== 5. 利用者の声 ===== */}
      <section className="border-t border-border/60 bg-secondary/30 py-14 md:py-16">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionEyebrow>Testimonials</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            利用者の声
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Card key={i} className="border-0 ring-1 ring-border">
                <CardHeader>
                  <Quote className="size-5 text-brand-accent" />
                  <CardTitle className="mt-2 text-base font-bold leading-heading">
                    {t.headline}
                  </CardTitle>
                  <div className="mt-1 inline-flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star
                        key={j}
                        className={
                          j < t.stars
                            ? "size-3.5 fill-brand-accent text-brand-accent"
                            : "size-3.5 text-border"
                        }
                      />
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm leading-body text-foreground">
                    {t.body}
                  </p>
                  <Separator />
                  <p className="text-xs text-muted-foreground">
                    {t.persona}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ===== 6. FAQ ===== */}
      <section className="bg-background py-14 md:py-16">
        <div className="mx-auto w-full max-w-3xl px-6">
          <SectionEyebrow>FAQ</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            よくあるご質問
          </h2>
          <Accordion
            multiple={false}
            className="mt-6 divide-y divide-border rounded-xl ring-1 ring-border"
          >
            {FAQS.map((f, i) => (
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
        </div>
      </section>

      {/* ===== 7. Form ===== */}
      <section
        id="quote-form"
        className="scroll-mt-20 border-t border-border/60 bg-secondary/30 py-14 md:py-16"
      >
        <div className="mx-auto w-full max-w-3xl px-6">
          <SectionEyebrow>Quote request</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            無料一括見積もり依頼
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            必要項目は3ステップで完了。所要 30秒です。
          </p>

          <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
            <QuoteForm preselectedCompanies={preselectedCompanies} />
          </div>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
            このサイトは reCAPTCHA で保護されており、Google の
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="mx-1 underline hover:text-foreground"
            >
              プライバシーポリシー
            </a>
            と
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="mx-1 underline hover:text-foreground"
            >
              利用規約
            </a>
            が適用されます。
          </p>
        </div>
      </section>

      {/* ===== 8. 安心ポイント ===== */}
      <section className="border-t border-border/60 bg-background py-14">
        <div className="mx-auto w-full max-w-6xl px-6">
          <SectionEyebrow>Peace of mind</SectionEyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-heading text-foreground sm:text-3xl">
            お申込みは安心の3つの設計
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <SafetyCard
              icon={<Lock className="size-5 text-success" />}
              title="個人情報を保管しません"
              body="ご入力いただいた情報は、提携業者・運営者へのメール送信後、原状回復ナビのデータベースに保存しない設計です。"
            />
            <SafetyCard
              icon={<Wallet className="size-5 text-success" />}
              title="お客様負担は完全ゼロ"
              body="申込み・見積取得・比較検討・キャンセル、すべての段階でお客様への請求は発生しません。"
            />
            <SafetyCard
              icon={<PhoneOff className="size-5 text-success" />}
              title="しつこい営業なし"
              body="原状回復ナビ側からの営業電話・DM・第三者への情報提供は一切行いません。連絡は依頼業者からのみです。"
            />
          </div>

          <div className="mt-10 flex justify-center">
            <Button
              render={<a href="#quote-form" />}
              size="lg"
              className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
            >
              無料で一括見積もり（30秒）
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </section>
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

function HeroCheck({ text }: { text: string }) {
  return (
    <li className="inline-flex items-center gap-1.5 text-brand-foreground/85">
      <CheckCircle2 className="size-4 text-brand-accent" />
      {text}
    </li>
  );
}

function StepCard({
  step,
  icon,
  title,
  body,
  meta,
  isLast,
}: {
  step: number;
  icon: React.ReactNode;
  title: string;
  body: string;
  meta: string;
  isLast?: boolean;
}) {
  return (
    <li className="relative">
      <Card className="h-full border-0 ring-1 ring-border">
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-brand text-brand-foreground">
              {icon}
            </span>
            <span className="font-en text-xs font-bold uppercase tracking-wider text-brand-accent">
              Step {step}
            </span>
          </div>
          <CardTitle className="mt-3 text-base font-bold leading-heading">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-body text-foreground">{body}</p>
          <p className="inline-flex items-center gap-1.5 rounded-md bg-secondary/60 px-2.5 py-1 text-xs font-bold text-brand">
            <Clock className="size-3" />
            {meta}
          </p>
        </CardContent>
      </Card>
      {!isLast && (
        <ArrowRight
          aria-hidden
          className="absolute right-[-22px] top-1/2 hidden size-5 -translate-y-1/2 text-border md:block"
        />
      )}
    </li>
  );
}

function BenefitCard({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card className="h-full border-0 ring-1 ring-border">
      <CardHeader>
        <span className="grid size-10 place-items-center rounded-lg bg-brand/10">
          {icon}
        </span>
        <CardTitle className="mt-3 text-base font-bold leading-heading">
          {title}
        </CardTitle>
        <CardDescription className="text-sm leading-body text-muted-foreground">
          {body}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function SafetyCard({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card className="h-full border-0 bg-success/5 ring-1 ring-success/20">
      <CardHeader>
        <span className="grid size-10 place-items-center rounded-lg bg-success/15">
          {icon}
        </span>
        <CardTitle className="mt-3 text-base font-bold leading-heading">
          {title}
        </CardTitle>
        <CardDescription className="text-sm leading-body text-muted-foreground">
          {body}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

/* ==========================================================================
   静的データ — サンプル
   ========================================================================== */
const TESTIMONIALS = [
  {
    headline: "貸主提示の見積から 32%減で着地",
    stars: 5,
    body: "貸主指定業者から提示された見積に違和感があり、原状回復ナビ経由で他社の相見積を取得。論点を整理した提案書を貸主に提出し、最終的に320万円の減額で合意できました。",
    persona: "都内 IT企業 / 総務マネージャー / 100坪規模",
  },
  {
    headline: "退去90日前の駆け込みでも対応",
    stars: 5,
    body: "退去日まで3ヶ月を切った状態での相談でしたが、編集部から提案された3社のうち1社が短納期で対応可能でした。スケジュールも金額も納得の着地です。",
    persona: "首都圏 サービス業 / 経理部長 / 60坪規模",
  },
  {
    headline: "5拠点を一括で進められた",
    stars: 4,
    body: "全国5拠点の同時退去という難しい案件でしたが、大規模対応に強い業者を提案いただき、共通の交渉戦略でまとめて進行できました。営業電話もなく安心です。",
    persona: "全国 メーカー / 総務部門 / 5拠点合計380坪",
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: "本当に無料で利用できますか？追加費用は発生しませんか？",
    a: "はい、お客様への請求は一切ありません。原状回復ナビは提携業者からの広告料で運営するメディア型モデルのため、申込み・見積取得・比較・キャンセルの全段階で完全無料です。",
  },
  {
    q: "何社から見積が届きますか？",
    a: "物件条件に合う最大3社からお送りします。条件によっては2社の場合もありますが、編集部が「提案価値のある」業者のみを選定するため、無関係な業者からの大量営業は発生しません。",
  },
  {
    q: "見積はいつ届きますか？",
    a: "原則として1営業日以内に各業者から直接メールが届きます。平日10〜18時の受付分は当日中、それ以外は翌営業日の対応です。お急ぎの場合はフォームの「相談内容」欄にその旨をご記載ください。",
  },
  {
    q: "業者を自分で指定することはできますか？",
    a: "はい、可能です。業者比較ページから気になる業者を選んで「比較見積を依頼」ボタンを押すと、選択した業者を含めた依頼ができます。指定業者と編集部選定業者の混在も可能です。",
  },
  {
    q: "依頼後にキャンセルしたい場合は？",
    a: "見積を受領した時点ではキャンセル料は一切発生しません。各業者と直接やりとりした上で、契約まで進めるかどうかは自由にご判断いただけます。",
  },
  {
    q: "個人情報はどのように扱われますか？",
    a: "ご入力いただいた情報は、提携業者および運営者への通知メール送信のみに使用し、原状回復ナビのデータベースには保存しません。第三者への提供・転売・営業目的の二次利用は一切行いません。",
  },
  {
    q: "首都圏以外のエリアでも対応可能ですか？",
    a: "提携業者の中には全国対応の業者も含まれています。物件所在地を入力いただければ、対応可能な業者のみが選定されます。地方物件で該当業者が見つからない場合は、その旨を編集部からご連絡いたします。",
  },
];
