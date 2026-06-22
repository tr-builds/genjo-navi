"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Filter,
  MapPin,
  Ruler,
  Send,
  Star,
  TrendingDown,
  Trophy,
  Users,
  Wallet,
  X,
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ComparisonTable } from "@/components/company/ComparisonTable";
import {
  AREA_OPTIONS,
  COMPANIES,
  PRICING_MODELS,
  SCALE_OPTIONS,
  filterCompanies,
} from "@/lib/companies";
import {
  MAX_COMPARISON,
  useCanAddMore,
  useComparisonStore,
  useIsSelected,
  useSelectedIds,
} from "@/lib/stores/comparison";
import type { Company, CompanyScale, PricingModel } from "@/types";

type FilterState = {
  pricingModels: Set<PricingModel>;
  areas: Set<string>;
  scales: Set<CompanyScale>;
};

const EMPTY_FILTERS: FilterState = {
  pricingModels: new Set(),
  areas: new Set(),
  scales: new Set(),
};

export function ComparisonView() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filtered = useMemo(
    () =>
      filterCompanies(COMPANIES, {
        pricingModels: Array.from(filters.pricingModels),
        areas: Array.from(filters.areas),
        scales: Array.from(filters.scales),
      }),
    [filters],
  );

  const filterCount =
    filters.pricingModels.size + filters.areas.size + filters.scales.size;

  function toggleFilter<K extends keyof FilterState>(
    key: K,
    value: FilterState[K] extends Set<infer V> ? V : never,
  ) {
    setFilters((prev) => {
      const next = new Set(prev[key] as Set<typeof value>);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...prev, [key]: next } as FilterState;
    });
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
  }

  const selectedCount = useComparisonStore((s) => s.selectedIds.length);

  return (
    <>
      {/* Page header */}
      <section className="border-b border-border/60 bg-gradient-to-b from-secondary/40 to-background py-12 md:py-16">
        <div className="mx-auto w-full max-w-6xl px-6">
          <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
            <Trophy className="size-3" />
            厳選10社を徹底比較
          </Badge>
          <h1 className="mt-4 text-3xl font-bold leading-heading tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">
            原状回復・B工事業者
            <br className="sm:hidden" />
            厳選10社を徹底比較
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-body text-muted-foreground">
            料金体系・削減実績・対応規模を横並びで比較。気になる業者を最大{MAX_COMPARISON}社まで選んで、
            そのまま一括見積もりを依頼できます。
          </p>
          <p className="mt-2 max-w-3xl text-xs text-muted-foreground">
            ※ ★評価は Google ビジネスプロフィール（MEO）公開レビューの集計値。各社公式サイト掲載の自社レビューは含めていません。
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 font-semibold text-success">
              <CheckCircle2 className="size-3.5" />
              中立メディア・提携10社
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Users className="size-3.5" />
              累計1,000件以上の利用実績
            </span>
          </div>
        </div>
      </section>

      {/* Layout: sidebar + main */}
      <section className="mx-auto w-full max-w-6xl px-6 py-10 pb-40 md:py-12">
        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          {/* Sidebar filter (PC) */}
          <aside className="hidden lg:block">
            <div className="sticky top-20">
              <FilterPanel
                filters={filters}
                onToggle={toggleFilter}
                onReset={resetFilters}
                total={COMPANIES.length}
                matched={filtered.length}
              />
            </div>
          </aside>

          <div>
            {/* Mobile: filter opener + result count */}
            <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
              <p className="text-sm text-muted-foreground">
                <span className="font-en font-bold text-foreground">
                  {filtered.length}
                </span>
                件の業者
                {filterCount > 0 && (
                  <span className="ml-2 text-xs text-brand">
                    （{filterCount}件絞り込み中）
                  </span>
                )}
              </p>
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger
                  render={
                    <Button variant="outline" size="sm">
                      <Filter className="size-4" data-icon="inline-start" />
                      フィルター
                      {filterCount > 0 && (
                        <Badge className="ml-1 bg-brand text-brand-foreground">
                          {filterCount}
                        </Badge>
                      )}
                    </Button>
                  }
                />
                <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>絞り込み</SheetTitle>
                  </SheetHeader>
                  <div className="px-4 pb-6">
                    <FilterPanel
                      filters={filters}
                      onToggle={toggleFilter}
                      onReset={resetFilters}
                      total={COMPANIES.length}
                      matched={filtered.length}
                      inline
                    />
                    <Button
                      className="mt-6 w-full bg-brand text-brand-foreground hover:bg-brand/90"
                      onClick={() => setDrawerOpen(false)}
                    >
                      {filtered.length}件を表示
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            {/* Desktop: result header */}
            <div className="hidden items-end justify-between lg:flex">
              <p className="text-sm text-muted-foreground">
                <span className="font-en text-lg font-bold text-foreground">
                  {filtered.length}
                </span>
                <span className="mx-1">件</span>
                の業者を表示中
                {filterCount > 0 && (
                  <span className="ml-2 text-xs font-semibold text-brand">
                    {filterCount}件のフィルター適用中
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                <span className="font-en font-semibold">{selectedCount}</span> /{" "}
                <span className="font-en">{MAX_COMPARISON}</span> 社選択中
              </p>
            </div>

            {/* Comparison table */}
            <div className="mt-5">
              <ComparisonTable companies={filtered} />
            </div>

            {/* Card grid */}
            <div className="mt-10">
              <h2 className="text-xl font-bold leading-heading text-foreground sm:text-2xl">
                各社の詳細
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                気になる業者はカードをクリックして詳細ページへ、または横のチェックで比較に追加してください。
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.length === 0 ? (
                  <p className="col-span-full rounded-xl border border-dashed border-border bg-secondary/30 p-8 text-center text-sm text-muted-foreground">
                    条件に合致する業者がありません。フィルターを解除してみてください。
                  </p>
                ) : (
                  filtered.map((c) => <CompanyCard key={c.id} company={c} />)
                )}
              </div>
            </div>

            {/* Guide */}
            <aside className="mt-14 rounded-2xl border border-border bg-secondary/40 p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                    <BookOpen className="size-5" />
                  </span>
                  <div>
                    <p className="text-base font-bold leading-heading text-foreground">
                      業者の選び方がわからないときは
                    </p>
                    <p className="mt-1 text-sm leading-body text-muted-foreground">
                      料金体系・対応規模・契約形態の違いを整理した、担当者向けガイドをご用意しています。
                    </p>
                  </div>
                </div>
                <Button render={<Link href="/column/basic/how-to-choose" />} variant="outline">
                  選び方ガイドを読む
                  <ArrowRight className="size-4" data-icon="inline-end" />
                </Button>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Floating CTA */}
      <FloatingSelectionBar />
    </>
  );
}

/* ==========================================================================
   Filter panel
   ========================================================================== */
function FilterPanel({
  filters,
  onToggle,
  onReset,
  total,
  matched,
  inline = false,
}: {
  filters: FilterState;
  onToggle: <K extends keyof FilterState>(
    key: K,
    value: FilterState[K] extends Set<infer V> ? V : never,
  ) => void;
  onReset: () => void;
  total: number;
  matched: number;
  inline?: boolean;
}) {
  const wrapper = inline
    ? ""
    : "rounded-2xl border border-border bg-card p-5 shadow-card";

  return (
    <div className={wrapper}>
      {!inline && (
        <div className="mb-5 flex items-center justify-between">
          <p className="text-sm font-bold text-foreground">絞り込み</p>
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-brand hover:underline"
          >
            リセット
          </button>
        </div>
      )}
      {!inline && (
        <p className="mb-5 rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
          <span className="font-en text-sm font-bold text-foreground">
            {matched}
          </span>
          <span className="mx-1">/</span>
          <span className="font-en">{total}</span>
          <span className="ml-1">社に合致</span>
        </p>
      )}

      <FilterGroup label="料金体系" icon={Wallet}>
        {PRICING_MODELS.map((p) => (
          <CheckRow
            key={p}
            label={p}
            checked={filters.pricingModels.has(p)}
            onChange={() => onToggle("pricingModels", p)}
          />
        ))}
      </FilterGroup>

      <FilterGroup label="対応エリア" icon={MapPin}>
        {AREA_OPTIONS.map((a) => (
          <CheckRow
            key={a}
            label={a}
            checked={filters.areas.has(a)}
            onChange={() => onToggle("areas", a)}
          />
        ))}
      </FilterGroup>

      <FilterGroup label="対応規模" icon={Ruler}>
        {SCALE_OPTIONS.map((s) => (
          <CheckRow
            key={s}
            label={s}
            checked={filters.scales.has(s)}
            onChange={() => onToggle("scales", s)}
          />
        ))}
      </FilterGroup>

      {inline && (
        <button
          type="button"
          onClick={onReset}
          className="mt-2 text-xs font-semibold text-brand hover:underline"
        >
          フィルターをリセット
        </button>
      )}
    </div>
  );
}

function FilterGroup({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-border/70 py-4 first:border-t-0 first:pt-0">
      <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-foreground">
        <Icon className="size-3.5 text-brand" />
        {label}
      </p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <Checkbox checked={checked} onCheckedChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

/* ==========================================================================
   Company card
   ========================================================================== */
function CompanyCard({ company }: { company: Company }) {
  const isSelected = useIsSelected(company.id);
  const canAddMore = useCanAddMore();
  const toggle = useComparisonStore((s) => s.toggle);
  const disabled = !isSelected && !canAddMore;

  return (
    <Card
      className={`relative border-0 ring-1 ring-border transition-all hover:shadow-card-hover ${
        isSelected ? "ring-2 ring-brand shadow-card-hover" : ""
      }`}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <Link href={`/company/${company.slug}`} className="flex items-center gap-3 group">
            <CardLogo company={company} />
            <div>
              <CardTitle className="text-base font-bold leading-heading text-foreground transition-colors group-hover:text-brand">
                {company.name}
              </CardTitle>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <Star className="size-3 fill-brand-accent text-brand-accent" />
                <span className="font-en font-semibold text-foreground">
                  {company.rating.toFixed(1)}
                </span>
                <span className="mx-1">/</span>
                <span className="font-en">{company.totalCases.toLocaleString()}</span>
                件
              </p>
            </div>
          </Link>
          <label className="flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => toggle(company.id)}
              disabled={disabled}
              aria-label={`${company.name} を比較に追加`}
            />
            <span>比較</span>
          </label>
        </div>
        <CardDescription className="text-sm leading-body text-muted-foreground">
          {company.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <ul className="space-y-1.5 text-sm text-foreground">
          {company.strengths.map((s) => (
            <li key={s} className="flex items-center gap-2">
              <span className="grid size-4 place-items-center rounded-full bg-brand/10 text-brand">
                <CheckCircle2 className="size-3" />
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/60 p-3 text-xs">
          <div>
            <p className="text-muted-foreground">料金体系</p>
            <p className="mt-0.5 font-semibold text-foreground">{company.pricingModel}</p>
          </div>
          <div>
            <p className="text-muted-foreground">参考価格</p>
            <p className="mt-0.5 font-en font-semibold text-foreground">
              {company.pricingDetail}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">平均削減率</p>
            <p className="mt-0.5 font-en font-bold text-success">
              {company.averageReductionRate}%
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">実績</p>
            <p className="mt-0.5 font-en font-semibold text-foreground">
              {company.totalCases.toLocaleString()}件
            </p>
          </div>
        </div>
      </CardContent>

      <CardFooter>
        <Button
          render={<Link href={`/company/${company.slug}`} />}
          variant="outline"
          size="sm"
          className="w-full"
        >
          詳細レビューを見る
          <ArrowRight className="size-3.5" data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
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

function CardLogo({ company }: { company: Company }) {
  if (company.logo) {
    return (
      <Image
        src={company.logo}
        alt={company.name}
        width={48}
        height={48}
        className="size-12 shrink-0 rounded-lg object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid size-12 shrink-0 place-items-center rounded-lg text-lg font-bold text-white"
      style={{ backgroundColor: logoBgFromId(company.id) }}
    >
      {company.name[0]}
    </span>
  );
}

/* ==========================================================================
   Floating selection bar (Zustand store-backed)
   ========================================================================== */
function FloatingSelectionBar() {
  const selectedIds = useSelectedIds();
  const remove = useComparisonStore((s) => s.remove);
  const clear = useComparisonStore((s) => s.clear);

  const selectedCompanies = COMPANIES.filter((c) => selectedIds.includes(c.id));
  if (selectedCompanies.length === 0) return null;

  const slugs = selectedCompanies.map((c) => c.slug).join(",");

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur shadow-[0_-8px_24px_-8px_rgb(15_23_42_/_0.12)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Badge className="shrink-0 bg-brand text-brand-foreground">
            <Trophy className="size-3" />
            {selectedCompanies.length}社選択中
          </Badge>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {selectedCompanies.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 py-0.5 pl-2 pr-1 text-xs font-medium text-foreground"
              >
                {c.name}
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  className="grid size-4 place-items-center rounded-full text-muted-foreground hover:bg-border hover:text-foreground"
                  aria-label={`${c.name} を選択解除`}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={clear}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            すべて解除
          </button>
          <Button
            render={<Link href={`/quote?c=${encodeURIComponent(slugs)}`} />}
            size="lg"
            className="bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
          >
            <Send className="size-4" data-icon="inline-start" />
            選んだ{selectedCompanies.length}社に一括見積もり
          </Button>
        </div>
      </div>
    </div>
  );
}
