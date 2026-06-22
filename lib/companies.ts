import path from "node:path";

import companiesData from "@/content/data/companies.json";
import type { Company, CompanyScale, PricingModel } from "@/types";

export type { Company, CompanyScale, PricingModel } from "@/types";

export const COMPANIES_ROOT = path.join(process.cwd(), "content", "companies");

/* ==========================================================================
   Filter options（フィルタ UI と filterCompanies が共有する選択肢）
   ========================================================================== */
export const PRICING_MODELS: PricingModel[] = [
  "成果報酬",
  "月額固定",
  "時間制",
  "業務報酬",
];

export const SCALE_OPTIONS: CompanyScale[] = ["小規模", "中規模", "大規模"];

export const AREA_OPTIONS: string[] = ["東京23区", "首都圏", "全国"];

/* ==========================================================================
   業者データ — content/data/companies.json から取得
   - JSON が単一情報源 (Single Source of Truth)
   - 編集は JSON ファイルを直接更新
   - 公開前に実データへ置換すること
   ========================================================================== */
export const COMPANIES: Company[] = companiesData as Company[];

/* ==========================================================================
   Query helpers
   ========================================================================== */
export async function getCompanies(): Promise<Company[]> {
  return COMPANIES;
}

export async function getCompanyBySlug(slug: string): Promise<Company | null> {
  return COMPANIES.find((c) => c.slug === slug) ?? null;
}

export type CompanyFilters = {
  pricingModels?: PricingModel[];
  areas?: string[];
  scales?: CompanyScale[];
};

export function filterCompanies(
  companies: Company[],
  filters: CompanyFilters,
): Company[] {
  return companies.filter((c) => {
    if (
      filters.pricingModels?.length &&
      !filters.pricingModels.includes(c.pricingModel)
    ) {
      return false;
    }
    if (
      filters.areas?.length &&
      !filters.areas.some((a) => c.areas.includes(a))
    ) {
      return false;
    }
    if (
      filters.scales?.length &&
      !filters.scales.some((s) => c.scales.includes(s))
    ) {
      return false;
    }
    return true;
  });
}
