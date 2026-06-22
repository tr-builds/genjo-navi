"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpDown,
  Star,
  TrendingDown,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  MAX_COMPARISON,
  useCanAddMore,
  useComparisonStore,
  useIsSelected,
} from "@/lib/stores/comparison";
import type { Company, CompanySortKey, PricingModel } from "@/types";

/* ==========================================================================
   並び替えキー定義
   ========================================================================== */
const SORT_TABS: { key: CompanySortKey; label: string }[] = [
  { key: "default", label: "標準" },
  { key: "pricingModel", label: "料金順" },
  { key: "averageReductionRate", label: "削減率順" },
  { key: "totalCases", label: "実績順" },
  { key: "rating", label: "評価順" },
];

/** 料金体系の並び順（予測しやすさ → ハイリスクハイリターン） */
const PRICING_ORDER: Record<PricingModel, number> = {
  月額固定: 0,
  時間制: 1,
  業務報酬: 2,
  成果報酬: 3,
};

/* ==========================================================================
   Props
   ========================================================================== */
type Props = {
  companies: Company[];
  /** 表本体の高さ上限（縦スクロール時のヘッダ sticky 用）。デフォルト 600px */
  maxHeight?: number;
};

/* ==========================================================================
   ComparisonTable
   ========================================================================== */
export function ComparisonTable({ companies, maxHeight = 600 }: Props) {
  const [sortKey, setSortKey] = useState<CompanySortKey>("default");

  const sorted = useMemo(() => {
    if (sortKey === "default") return companies;
    const arr = [...companies];
    switch (sortKey) {
      case "pricingModel":
        arr.sort(
          (a, b) =>
            (PRICING_ORDER[a.pricingModel] ?? 99) -
            (PRICING_ORDER[b.pricingModel] ?? 99),
        );
        break;
      case "averageReductionRate":
        arr.sort((a, b) => b.averageReductionRate - a.averageReductionRate);
        break;
      case "totalCases":
        arr.sort((a, b) => b.totalCases - a.totalCases);
        break;
      case "rating":
        arr.sort((a, b) => b.rating - a.rating);
        break;
    }
    return arr;
  }, [companies, sortKey]);

  return (
    <div>
      {/* Sort tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <ArrowUpDown className="size-3.5" />
          並び替え:
        </span>
        {SORT_TABS.map((t) => {
          const active = sortKey === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSortKey(t.key)}
              aria-pressed={active}
              className={[
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                active
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-brand/40 hover:text-foreground",
              ].join(" ")}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Table — 横スクロール (SP) + 縦スクロール時の sticky header */}
      <div className="overflow-hidden rounded-xl ring-1 ring-border">
        <div className="overflow-auto" style={{ maxHeight }}>
          <Table className="min-w-[1080px]">
            <TableHeader className="sticky top-0 z-10 bg-secondary/95 backdrop-blur">
              <TableRow>
                <TableHead className="w-14 text-center">比較</TableHead>
                <TableHead className="min-w-[220px] font-semibold text-foreground">
                  社名
                </TableHead>
                <TableHead className="min-w-[140px] font-semibold text-foreground">
                  料金体系
                </TableHead>
                <TableHead className="font-semibold text-foreground">
                  平均削減率
                </TableHead>
                <TableHead className="font-semibold text-foreground">
                  実績件数
                </TableHead>
                <TableHead className="min-w-[120px] font-semibold text-foreground">
                  対応エリア
                </TableHead>
                <TableHead className="min-w-[120px] font-semibold text-foreground">
                  対応規模
                </TableHead>
                <TableHead className="min-w-[200px] font-semibold text-foreground">
                  特徴
                </TableHead>
                <TableHead className="w-32"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    該当する業者がありません。
                  </TableCell>
                </TableRow>
              ) : (
                sorted.map((c) => <Row key={c.id} company={c} />)
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Hint */}
      <p className="mt-3 text-xs text-muted-foreground">
        最大 <span className="font-en font-semibold">{MAX_COMPARISON}</span>{" "}
        社まで「比較に追加」できます。選択した業者は画面下のバーから一括見積もり依頼へ進めます。
      </p>
    </div>
  );
}

/* ==========================================================================
   Row — 1社分（チェックボックスは Zustand store と同期）
   ========================================================================== */
function Row({ company }: { company: Company }) {
  const isSelected = useIsSelected(company.id);
  const canAddMore = useCanAddMore();
  const toggle = useComparisonStore((s) => s.toggle);
  const disabled = !isSelected && !canAddMore;

  return (
    <TableRow
      data-state={isSelected ? "selected" : undefined}
      className={[
        "transition-colors hover:bg-brand/5",
        isSelected ? "bg-brand/5" : "",
      ].join(" ")}
    >
      <TableCell className="text-center align-middle">
        <Checkbox
          checked={isSelected}
          onCheckedChange={() => toggle(company.id)}
          disabled={disabled}
          aria-label={`${company.name} を比較に追加`}
        />
      </TableCell>

      <TableCell className="align-middle">
        <Link
          href={`/company/${company.slug}`}
          className="group/name flex items-center gap-3"
        >
          <CompanyLogo company={company} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground transition-colors group-hover/name:text-brand">
              {company.name}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="size-3 fill-brand-accent text-brand-accent" />
              <span className="font-en font-semibold text-foreground">
                {company.rating.toFixed(1)}
              </span>
            </p>
          </div>
        </Link>
      </TableCell>

      <TableCell className="align-middle">
        <Badge variant="secondary" className="font-normal">
          {company.pricingModel}
        </Badge>
        <p className="mt-1 font-en text-xs text-muted-foreground">
          {company.pricingDetail}
        </p>
      </TableCell>

      <TableCell className="align-middle">
        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 font-en text-xs font-bold text-success">
          <TrendingDown className="size-3" />
          {company.averageReductionRate}%
        </span>
      </TableCell>

      <TableCell className="align-middle font-en text-sm text-foreground">
        {company.totalCases.toLocaleString()}件
      </TableCell>

      <TableCell className="align-middle text-xs text-muted-foreground">
        {company.areas.join(" / ")}
      </TableCell>

      <TableCell className="align-middle text-xs text-muted-foreground">
        {company.scales.join(" / ")}
      </TableCell>

      <TableCell className="align-middle">
        <div className="flex flex-wrap gap-1">
          {company.strengths.slice(0, 2).map((s) => (
            <Badge key={s} variant="secondary" className="font-normal">
              {s}
            </Badge>
          ))}
          {company.strengths.length > 2 && (
            <span className="text-[11px] text-muted-foreground">
              他{company.strengths.length - 2}点
            </span>
          )}
        </div>
      </TableCell>

      <TableCell className="align-middle">
        <Button
          render={<Link href={`/company/${company.slug}`} />}
          variant="outline"
          size="xs"
        >
          詳細を見る
          <ArrowRight className="size-3" data-icon="inline-end" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

/* ==========================================================================
   ロゴ — 画像 or 頭文字フォールバック
   ========================================================================== */
function CompanyLogo({ company }: { company: Company }) {
  if (company.logo) {
    return (
      <Image
        src={company.logo}
        alt={company.name}
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-md object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-md text-base font-bold text-white"
      style={{ backgroundColor: logoBgFromId(company.id) }}
    >
      {company.name[0]}
    </span>
  );
}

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
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return LOGO_PALETTE[Math.abs(h) % LOGO_PALETTE.length];
}
