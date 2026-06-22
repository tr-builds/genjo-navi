"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Building,
  Cpu,
  Siren,
  Wallet,
  Star,
  ArrowRight,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Company = {
  slug: string;
  name: string;
  tagline: string;
  rating: number;
  strengths: string[];
  priceBand: string;
};

type PurposeGroup = {
  value: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  /** 上部に敷く 240px のキービジュアル */
  image: string;
  /** ビジュアル上に重ねる白文字キャッチ */
  heroCopy: string;
  companies: Company[];
};

const GROUPS: PurposeGroup[] = [
  {
    value: "enterprise",
    label: "大企業向け",
    icon: Building,
    description: "200坪以上・全国拠点・複数棟同時など、規模が大きい案件に強い会社",
    image: "/images/companies/purpose-01-enterprise.webp",
    heroCopy: "200坪以上の大規模案件を、専任PMが一元管理",
    companies: [
      {
        slug: "genjo-partners",
        name: "原状回復パートナーズ",
        tagline: "専任PM制度で全国案件を一元管理",
        rating: 4.9,
        strengths: ["大規模1,200件超", "全国47都道府県", "監修付き見積"],
        priceBand: "¥12,000〜¥24,000 / 坪",
      },
      {
        slug: "office-restore",
        name: "オフィスリストア東京",
        tagline: "都内再開発物件の原状回復に豊富な実績",
        rating: 4.8,
        strengths: ["再開発物件◎", "夜間・休日対応", "法務連携"],
        priceBand: "¥14,000〜¥28,000 / 坪",
      },
    ],
  },
  {
    value: "it",
    label: "IT企業向け",
    icon: Cpu,
    description: "サーバー室・フリーアドレス・スマートロック等、IT特有の造作に対応",
    image: "/images/companies/purpose-02-it.webp",
    heroCopy: "サーバー室・OAフロア・セキュリティ扉までフルカバー",
    companies: [
      {
        slug: "renewal-works",
        name: "リニューアルワークス",
        tagline: "スタートアップ〜上場IT企業の移転を200社以上支援",
        rating: 4.8,
        strengths: ["サーバー室撤去", "セキュリティ扉対応", "配線・OAフロア"],
        priceBand: "¥11,000〜¥22,000 / 坪",
      },
      {
        slug: "tech-office-design",
        name: "テックオフィスデザイン",
        tagline: "WeWork・SPACES退去の原状回復で指名多数",
        rating: 4.7,
        strengths: ["シェアオフィス対応", "短納期", "備品引取付き"],
        priceBand: "¥10,000〜¥20,000 / 坪",
      },
    ],
  },
  {
    value: "urgent",
    label: "緊急対応",
    icon: Siren,
    description: "退去まで残り90日未満・突発的な移転に最短着工で対応",
    image: "/images/companies/purpose-03-urgent.webp",
    heroCopy: "退去まで残り90日でも、最短3日で着工",
    companies: [
      {
        slug: "quick-reform",
        name: "クイックリフォーム",
        tagline: "24時間受付・最短3日で着工",
        rating: 4.6,
        strengths: ["24時間受付", "最短3日着工", "全国エリア"],
        priceBand: "¥13,000〜¥26,000 / 坪",
      },
    ],
  },
  {
    value: "cost",
    label: "コスト重視",
    icon: Wallet,
    description: "指定業者の見積から減額交渉・相見積を前提に動いてくれる会社",
    image: "/images/companies/purpose-04-cost.webp",
    heroCopy: "指定業者の見積から、平均30%以上の減額実績",
    companies: [
      {
        slug: "best-b-kouji",
        name: "ベストB工事",
        tagline: "平均38%の減額実績、成果報酬プランあり",
        rating: 4.7,
        strengths: ["平均38%減額", "相見積テンプレ", "成果報酬型"],
        priceBand: "¥8,000〜¥18,000 / 坪",
      },
      {
        slug: "reduce-pro",
        name: "減額プロ",
        tagline: "B工事見直しに特化した独立系コンサル",
        rating: 4.6,
        strengths: ["B工事のみ対応", "工事区分査定", "契約書監修"],
        priceBand: "¥9,000〜¥19,000 / 坪",
      },
    ],
  },
];

export function PurposeTabs() {
  return (
    <Tabs defaultValue="enterprise">
      <TabsList className="h-auto flex-wrap justify-start gap-2 bg-transparent p-0">
        {GROUPS.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="h-10 rounded-full border border-border bg-background px-4 data-active:bg-brand data-active:text-brand-foreground data-active:border-brand"
          >
            <Icon className="size-4" data-icon="inline-start" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>

      {GROUPS.map(({ value, description, companies, image, heroCopy, label, icon: Icon }) => (
        <TabsContent key={value} value={value} className="mt-6">
          {/* キービジュアル */}
          <div className="relative mb-5 h-60 w-full overflow-hidden rounded-2xl ring-1 ring-border">
            <Image
              src={image}
              alt={`${label}のおすすめ業者イメージ`}
              fill
              sizes="(max-width: 1024px) 100vw, 1100px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand/85 via-brand/55 to-brand/20" />
            <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-8">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-foreground/15 px-3 py-1 text-xs font-semibold text-brand-foreground backdrop-blur">
                <Icon className="size-3.5" />
                {label}
              </span>
              <p className="mt-3 max-w-xl text-balance text-xl font-bold leading-heading text-brand-foreground sm:text-2xl">
                {heroCopy}
              </p>
            </div>
          </div>
          <p className="mb-5 max-w-2xl text-sm leading-body text-muted-foreground">
            {description}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {companies.map((c) => (
              <Card key={c.slug} className="border-0 ring-1 ring-border">
                <CardHeader>
                  <div className="flex items-center justify-between gap-4">
                    <CardTitle className="text-base font-bold text-foreground">
                      {c.name}
                    </CardTitle>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-accent">
                      <Star className="size-4 fill-brand-accent" />
                      <span className="font-en">{c.rating.toFixed(1)}</span>
                    </span>
                  </div>
                  <CardDescription className="text-sm leading-body text-muted-foreground">
                    {c.tagline}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {c.strengths.map((s) => (
                      <Badge key={s} variant="secondary" className="font-normal">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <div className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
                    参考価格帯:{" "}
                    <span className="font-en font-semibold text-foreground">
                      {c.priceBand}
                    </span>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    render={<Link href={`/company/${c.slug}`} />}
                    variant="outline"
                    size="sm"
                  >
                    詳細を見る
                    <ArrowRight className="size-3.5" data-icon="inline-end" />
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
