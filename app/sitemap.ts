import type { MetadataRoute } from "next";

import { COMPANIES } from "@/lib/companies";
import { ALL_CATEGORIES, getAllArticles } from "@/lib/mdx";
import { SITE_URL } from "@/lib/seo";

/**
 * 動的サイトマップ。記事公開や業者追加に追従する。
 *
 * priority / changeFrequency の方針:
 * - TOP / 比較 : 最重要更新ハブ → 1.0 / weekly
 * - 業者詳細      : SEO 流入の主戦場 → 0.9 / weekly
 * - コラム記事    : ストック型コンテンツ → 0.7 / monthly（記事の updatedAt を反映）
 * - カテゴリ一覧 : 集約ページ → 0.6 / weekly
 * - その他静的    : 0.5 / yearly〜monthly
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const articles = await getAllArticles();

  const top: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/company`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/company/ranking`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/column`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/quote`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/tool/calculator`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/tool/diagnosis`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
  ];

  const companyDetails: MetadataRoute.Sitemap = COMPANIES.map((c) => ({
    url: `${SITE_URL}/company/${c.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const categories: MetadataRoute.Sitemap = ALL_CATEGORIES.map((cat) => ({
    url: `${SITE_URL}/column/${cat}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const articleEntries: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${SITE_URL}/column/${a.category}/${a.slug}`,
    lastModified: new Date(a.updatedAt ?? a.publishedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...top, ...companyDetails, ...categories, ...articleEntries];
}
