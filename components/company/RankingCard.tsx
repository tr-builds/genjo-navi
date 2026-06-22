import Image from "next/image";
import Link from "next/link";
import { Award, Building2, Crown, Medal, Send, Star, TrendingDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import type { Company } from "@/types";

type Props = {
  rank: number;
  company: Company;
};

/* ==========================================================================
   メダル定義 — 1-3 位は金/銀/銅、それ以降はネイビー
   ========================================================================== */
type MedalStyle = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** 順位バッジのグラデーション + 文字色 */
  badgeClass: string;
  /** カード外周のリング（上位3枚を強調） */
  ringClass: string;
};

const MEDALS: Record<number, MedalStyle> = {
  1: {
    label: "GOLD",
    icon: Crown,
    badgeClass:
      "bg-gradient-to-br from-yellow-300 to-amber-500 text-amber-950 ring-2 ring-amber-300/60 shadow-[0_4px_12px_-2px_rgb(245_158_11_/_0.45)]",
    ringClass: "ring-2 ring-amber-300/70 shadow-card-hover",
  },
  2: {
    label: "SILVER",
    icon: Medal,
    badgeClass:
      "bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 ring-2 ring-slate-300/60 shadow-[0_4px_12px_-2px_rgb(100_116_139_/_0.35)]",
    ringClass: "ring-2 ring-slate-300/70",
  },
  3: {
    label: "BRONZE",
    icon: Award,
    badgeClass:
      "bg-gradient-to-br from-orange-300 to-amber-700 text-orange-950 ring-2 ring-orange-400/60 shadow-[0_4px_12px_-2px_rgb(180_83_9_/_0.4)]",
    ringClass: "ring-2 ring-orange-300/70",
  },
};

const DEFAULT_MEDAL: MedalStyle = {
  label: "",
  icon: Building2,
  badgeClass: "bg-brand text-brand-foreground",
  ringClass: "ring-1 ring-border",
};

/* ==========================================================================
   ロゴ — 画像 or 頭文字フォールバック
   ========================================================================== */
const LOGO_PALETTE = [
  "#1e3a5f",
  "#ea580c",
  "#059669",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
  "#0ea5e9",
  "#f59e0b",
  "#475569",
  "#be185d",
];

function logoBgFromId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return LOGO_PALETTE[Math.abs(h) % LOGO_PALETTE.length];
}

function CompanyLogo({ company }: { company: Company }) {
  if (company.logo) {
    return (
      <Image
        src={company.logo}
        alt={company.name}
        width={48}
        height={48}
        className="size-12 shrink-0 rounded-lg object-cover ring-1 ring-border"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid size-12 shrink-0 place-items-center rounded-lg text-xl font-bold text-white ring-1 ring-border"
      style={{ backgroundColor: logoBgFromId(company.id) }}
    >
      {company.name[0]}
    </span>
  );
}

/* ==========================================================================
   星評価 — overflow-clip による小数対応（4.5 = 90% 塗り）
   ========================================================================== */
function StarRating({ value, max = 5 }: { value: number; max?: number }) {
  const pct = Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <span
      className="relative inline-flex"
      aria-label={`評価 ${value.toFixed(1)} / ${max}`}
    >
      <span className="flex gap-0.5">
        {Array.from({ length: max }).map((_, i) => (
          <Star key={`bg-${i}`} className="size-4 text-muted-foreground/30" />
        ))}
      </span>
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 overflow-hidden"
        style={{ width: `${pct}%` }}
      >
        <span className="flex gap-0.5">
          {Array.from({ length: max }).map((_, i) => (
            <Star
              key={`fg-${i}`}
              className="size-4 fill-brand-accent text-brand-accent"
            />
          ))}
        </span>
      </span>
    </span>
  );
}

/* ==========================================================================
   RankingCard
   ========================================================================== */
export function RankingCard({ rank, company }: Props) {
  const medal = MEDALS[rank] ?? DEFAULT_MEDAL;
  const Icon = medal.icon;
  const isTop3 = rank <= 3;

  return (
    <Card
      data-rank={rank}
      className={[
        "group relative h-full border-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-card-hover",
        medal.ringClass,
      ].join(" ")}
    >
      {/* ===== Top: rank badge + logo ===== */}
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div
            className={[
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-en text-sm font-bold leading-none",
              medal.badgeClass,
            ].join(" ")}
          >
            <Icon className="size-3.5" />
            <span>#{rank}</span>
            {isTop3 && (
              <span className="text-[10px] font-bold tracking-wider opacity-80">
                {medal.label}
              </span>
            )}
          </div>
          <CompanyLogo company={company} />
        </div>

        {/* ===== Name + rating ===== */}
        <div className="space-y-1.5">
          <Link
            href={`/company/${company.slug}`}
            className="block text-lg font-bold leading-heading text-foreground transition-colors hover:text-brand"
          >
            {company.name}
          </Link>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <StarRating value={company.rating} />
            <span className="font-en font-semibold text-foreground">
              {company.rating.toFixed(1)}
            </span>
          </div>
        </div>
      </CardHeader>

      {/* ===== Middle: KPI rows ===== */}
      <CardContent className="space-y-3">
        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <KpiRow
            label="平均削減率"
            value={`${company.averageReductionRate}%`}
            valueClass="text-success"
            icon={TrendingDown}
            iconClass="text-success"
          />
          <KpiRow
            label="実績"
            value={`${company.totalCases.toLocaleString()}件`}
          />
          <KpiRow label="料金" value={company.pricingModel} />
        </div>

        {/* ===== Strengths ===== */}
        <div className="border-t border-border pt-3">
          <div className="flex flex-wrap gap-1.5">
            {company.strengths.slice(0, 3).map((s) => (
              <Badge key={s} variant="secondary" className="font-normal">
                {s}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>

      {/* ===== Footer: CTAs ===== */}
      <CardFooter className="grid grid-cols-2 gap-2 border-t border-border pt-3">
        <Button
          render={<Link href={`/company/${company.slug}`} />}
          variant="outline"
          size="sm"
        >
          詳細を見る
        </Button>
        <Button
          render={<Link href={`/quote?c=${company.slug}`} />}
          size="sm"
          className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
        >
          <Send className="size-3.5" data-icon="inline-start" />
          見積もり
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ==========================================================================
   KPI 1行
   ========================================================================== */
function KpiRow({
  label,
  value,
  valueClass = "text-foreground",
  icon: Icon,
  iconClass = "text-muted-foreground",
}: {
  label: string;
  value: string;
  valueClass?: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={[
          "inline-flex items-center gap-1 font-en text-sm font-bold",
          valueClass,
        ].join(" ")}
      >
        {Icon && <Icon className={["size-3.5", iconClass].join(" ")} />}
        {value}
      </span>
    </div>
  );
}
