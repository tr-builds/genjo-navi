import type { Metadata } from "next";

import type { ArticleMeta, ArticleFaq } from "@/lib/mdx";
import type { Company, CompanyReview } from "@/types";

/* ==========================================================================
   Site-wide constants
   ========================================================================== */
export const SITE_URL = "https://genjo-navi.jp";
export const SITE_NAME = "原状回復ナビ";
export const SITE_NAME_ALT = "genjo-navi";
export const SITE_DESCRIPTION =
  "オフィス原状回復・B工事の比較メディア。費用相場、工事区分、業者選定のポイントを解説します。";
export const ORG_LOGO_PATH = "/logo.png";
export const DEFAULT_OG_IMAGE = "/og/top.png";

/** 絶対URLに正規化（既に http から始まれば素通し） */
export function absoluteUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http")) return pathOrUrl;
  return new URL(pathOrUrl, SITE_URL).toString();
}

/* ==========================================================================
   buildMetadata — title / description / OGP / Twitter / canonical を一括生成
   ========================================================================== */
type BuildMetadataInput = {
  title: string;
  description?: string;
  /** ルートからの相対パス（例: "/column"）。クエリは付けない */
  path?: string;
  /** 既定は /og/top.png。各ページは独自OGPを渡せる */
  ogImage?: string;
  /** "website" | "article" など。article 詳細ページのみ "article" を渡す */
  type?: "website" | "article";
  /** 公開日（article 用） */
  publishedTime?: string;
  /** 更新日（article 用） */
  modifiedTime?: string;
  /** 著者（article 用） */
  authors?: string[];
  /** noindex を付けたい時 */
  noIndex?: boolean;
};

export function buildMetadata({
  title,
  description = SITE_DESCRIPTION,
  path = "/",
  ogImage = DEFAULT_OG_IMAGE,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  noIndex = false,
}: BuildMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const ogImageUrl = absoluteUrl(ogImage);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      locale: "ja_JP",
      type,
      ...(type === "article" && {
        publishedTime,
        modifiedTime,
        authors,
      }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
    ...(noIndex && { robots: { index: false, follow: false } }),
  };
}

/* ==========================================================================
   構造化データヘルパ
   - 全て plain object を返す。<script> への埋込みは <JsonLd> で行う。
   ========================================================================== */

export function generateWebsiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: SITE_NAME_ALT,
    url: SITE_URL,
    inLanguage: "ja-JP",
    description: SITE_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/column?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    alternateName: SITE_NAME_ALT,
    url: SITE_URL,
    logo: absoluteUrl(ORG_LOGO_PATH),
    description: SITE_DESCRIPTION,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@genjo-navi.jp",
      availableLanguage: ["Japanese"],
    },
  };
}

export type ArticleSchemaInput = {
  meta: ArticleMeta;
  /** 記事の絶対 URL。canonical と一致させる */
  url: string;
};

export function generateArticleSchema({ meta, url }: ArticleSchemaInput) {
  const ogImage = meta.ogImage ? absoluteUrl(meta.ogImage) : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: meta.title,
    description: meta.description,
    datePublished: meta.publishedAt,
    dateModified: meta.updatedAt ?? meta.publishedAt,
    author: { "@type": "Organization", name: meta.author ?? `${SITE_NAME}編集部` },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl(ORG_LOGO_PATH),
      },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    ...(ogImage && { image: ogImage }),
    ...(meta.tags && meta.tags.length > 0 && { keywords: meta.tags.join(",") }),
  };
}

export function generateFAQSchema(faqs: ArticleFaq[] | undefined | null) {
  if (!faqs || faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** Breadcrumb の各ノード。url は絶対 URL を渡す */
export type BreadcrumbItem = { name: string; url: string };

export function generateBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * 業者レビューページ用の Organization + AggregateRating + Review を返す。
 * review が無い、または cases が空のときは review プロパティを省略する。
 */
export function generateReviewSchema(
  company: Company,
  review: CompanyReview | null,
) {
  const reviews =
    review?.cases.slice(0, 1).map((c) => ({
      "@type": "Review" as const,
      reviewBody: c.description,
      itemReviewed: {
        "@type": "Service" as const,
        name: `${company.name} の原状回復サービス`,
      },
      author: {
        "@type": "Organization" as const,
        name: `${SITE_NAME}編集部`,
      },
      reviewRating: {
        "@type": "Rating" as const,
        ratingValue: company.rating.toFixed(1),
        bestRating: "5",
      },
    })) ?? [];

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: company.name,
    url: company.websiteUrl,
    description: company.description,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: company.rating.toFixed(1),
      bestRating: "5",
      worstRating: "1",
      ratingCount: company.totalCases,
    },
    ...(reviews.length > 0 && { review: reviews }),
  };
}
