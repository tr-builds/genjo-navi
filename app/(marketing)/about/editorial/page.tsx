import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileSearch,
  Handshake,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

import { JsonLd } from "@/components/shared/JsonLd";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  buildMetadata,
  generateBreadcrumbSchema,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
} from "@/lib/seo";

const PAGE_TITLE = "編集方針｜原状回復ナビの運営・制作プロセス";
const PAGE_DESCRIPTION =
  "原状回復ナビの編集方針・制作プロセス・更新ポリシー・利益相反の取り扱いを公開。中立な比較メディアとしての運営姿勢と、提携業者との関係を明示します。";

export const metadata: Metadata = buildMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: "/about/editorial",
});

const PRINCIPLES = [
  {
    icon: Compass,
    title: "中立性を最優先する",
    body: "提携 8 社のいずれかに肩入れして表現することはしない。比較記事・業者紹介では、強みと留意点を必ず両方併記する。",
  },
  {
    icon: ShieldCheck,
    title: "監修体制を装わない",
    body: "現状、当編集部は専門家による内容監修を受けていない。記事内に「監修」「監修済み」「○○監修」などの表現は使わない。代わりに国交省ガイドライン等の一次ソースを明示する。",
  },
  {
    icon: BookOpen,
    title: "出典を明示する",
    body: "数値・判例・ガイドライン引用は、可能な限り一次資料に直接リンク。提携業者の実績データは、提供元と集計期間を併記する。",
  },
  {
    icon: Users,
    title: "総務担当者の現場感に合わせる",
    body: "ターゲットはオフィス退去を担当する中小〜中堅企業の総務担当者（35〜50 歳）。専門用語は初出時に注釈を入れ、判断にそのまま使える具体度で書く。",
  },
];

const PIPELINE = [
  {
    icon: FileSearch,
    label: "01. 検索意図とキーワードの定義",
    body: "想定読者と検索意図、上位表示されているページ種別（記事 / サービス / 比較）、AI Overview への露出有無を確認。CV 距離が遠いキーワードは原則扱わない。",
  },
  {
    icon: ClipboardList,
    label: "02. 骨子と独自情報の設計",
    body: "見出し設計と検索意図網羅は編集部主導で行い、提携 8 社の取材データ・削減事例・国交省ガイドライン引用など独自情報を組み込む箇所を事前に決める。",
  },
  {
    icon: BookOpen,
    label: "03. 執筆と社内チェック",
    body: "AI への丸投げはしない。AI を骨子作成や下書きに使う場合でも、独自情報の挿入と表現の磨き込みは編集部が手で行う。NG 表現リストでセルフチェックしてから公開する。",
  },
  {
    icon: RefreshCw,
    label: "04. 公開後の更新",
    body: "四半期ごとに本文をレビューし、料金レンジ・実績数値・引用 URL を最新化。本質的な更新があった場合のみ updatedAt を進める。日付だけ動かす形式的な更新はしない。",
  },
];

export default function EditorialPolicyPage() {
  const breadcrumb = generateBreadcrumbSchema([
    { name: "TOP", url: SITE_URL },
    { name: "運営情報", url: absoluteUrl("/about") },
    { name: "編集方針", url: absoluteUrl("/about/editorial") },
  ]);

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-20">
      <JsonLd data={breadcrumb} />

      <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
        <Compass className="size-3" />
        Editorial policy
      </Badge>

      <h1 className="mt-4 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl">
        編集方針
        <br className="sm:hidden" />
        ｜原状回復ナビの運営・制作プロセス
      </h1>

      <p className="mt-4 text-base leading-body text-muted-foreground sm:text-lg">
        {SITE_NAME}は、オフィス原状回復・B工事の中立比較メディアです。
        記事は提携 8 社からの取材データ・編集部独自の調査・国交省ガイドラインなど
        一次ソースをもとに作成しています。本ページでは、当編集部の運営方針・
        制作プロセス・更新ポリシーを公開します。
      </p>

      {/* 1. 編集方針 */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold leading-heading text-foreground">
          1. 編集方針
        </h2>
        <p className="mt-3 text-sm leading-body text-muted-foreground">
          総務担当者にとって判断材料になる、地に足のついた情報を出すことを最優先します。
          以下の 4 原則を、すべての記事に共通して適用しています。
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="border-0 ring-1 ring-border">
              <CardHeader>
                <span className="grid size-10 place-items-center rounded-lg bg-brand/10 text-brand">
                  <Icon className="size-5" />
                </span>
                <CardTitle className="mt-3 text-base font-bold leading-heading">
                  {title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-body text-muted-foreground">
                  {body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 2. 制作プロセス */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold leading-heading text-foreground">
          2. 記事の制作プロセス
        </h2>
        <p className="mt-3 text-sm leading-body text-muted-foreground">
          各記事は次の 4 ステップで制作・更新しています。
        </p>
        <ol className="mt-6 space-y-4">
          {PIPELINE.map(({ icon: Icon, label, body }) => (
            <li
              key={label}
              className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-brand-foreground">
                <Icon className="size-5" />
              </span>
              <div>
                <p className="font-bold leading-heading text-foreground">
                  {label}
                </p>
                <p className="mt-2 text-sm leading-body text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 3. 一次ソースのリスト */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold leading-heading text-foreground">
          3. 主に参照している一次ソース
        </h2>
        <p className="mt-3 text-sm leading-body text-muted-foreground">
          法令・判例・公的ガイドラインは、可能な限り一次資料に直接リンクしています。
          代表的なソースは以下のとおり。
        </p>
        <ul className="mt-4 space-y-3 text-sm leading-body text-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-accent" />
            <a
              href="https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk3_000020.html"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-dotted underline-offset-2 hover:text-brand"
            >
              国土交通省「原状回復をめぐるトラブルとガイドライン」
            </a>
            <span className="text-muted-foreground">
              （オフィス賃貸の判例形成でも参照される実務上の判断基準）
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-accent" />
            <span>
              提携 8 社からの取材データ（直近 3 年の対応案件・坪単価レンジ・削減事例）
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-accent" />
            <span>
              関連する判例（東京高裁 平成 12 年 12 月 27 日判決ほか）
            </span>
          </li>
        </ul>
      </section>

      {/* 4. 利益相反 */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold leading-heading text-foreground">
          4. 利益相反の取り扱い
        </h2>
        <div className="mt-4 space-y-4 text-sm leading-body text-foreground">
          <p>
            <strong>収益構造</strong>：当サイトの収益は、提携業者からの広告掲載料および
            一括見積もり経由での成約手数料です。利用者からの料金は一切いただきません。
          </p>
          <p>
            <strong>記事内表現の中立性</strong>：提携業者の選定・記事内の評価・ランキング
            掲載順位は、編集部の独立した判断に基づきます。広告料の多寡で順位を変えることは
            ありません。比較記事では、各社の強みと留意点を必ず両方併記しています。
          </p>
          <p>
            <strong>レビュー点数の出所</strong>：業者ページに掲載している ★ 評価は、
            Google ビジネスプロフィール（MEO）公開レビューの集計値です。各社公式サイトの
            自社レビューは含めていません。
          </p>
        </div>
      </section>

      {/* 5. 更新と訂正 */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold leading-heading text-foreground">
          5. 更新・訂正のポリシー
        </h2>
        <div className="mt-4 space-y-4 text-sm leading-body text-foreground">
          <p>
            記事内容は、四半期ごとに編集部が見直しています。料金レンジ・実績数値・
            引用 URL に変更があれば本文を改訂し、`updatedAt` を進めます。
          </p>
          <p>
            事実誤認・誤字脱字・引用元の URL 切れなど、記事内容に問題がある場合は、
            <Link
              href="/contact"
              className="ml-0.5 underline decoration-dotted underline-offset-2 hover:text-brand"
            >
              お問い合わせフォーム
            </Link>
            よりご指摘ください。確認のうえ、可能な限り迅速に訂正します。
          </p>
        </div>
      </section>

      {/* 6. お問い合わせ */}
      <section className="mt-12 rounded-2xl bg-secondary/40 p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
            <Handshake className="size-5" />
          </span>
          <div className="text-sm leading-body text-foreground">
            <p className="font-bold">取材・寄稿・提携のご相談</p>
            <p className="mt-2 text-muted-foreground">
              業界記者・士業・原状回復領域の事業会社からの取材依頼、寄稿、
              提携掲載のご相談は
              <Link
                href="/contact"
                className="ml-0.5 underline decoration-dotted underline-offset-2 hover:text-brand"
              >
                お問い合わせフォーム
              </Link>
              よりお気軽にどうぞ。
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
