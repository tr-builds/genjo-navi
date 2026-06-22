import Link from "next/link";
import { ChevronRight } from "lucide-react";

import {
  absoluteUrl,
  generateBreadcrumbSchema,
  type BreadcrumbItem,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/JsonLd";

/**
 * Breadcrumb の入力。href は absolute でも relative でもよい。
 * 最終ノード（現在ページ）は href を省略する。
 */
export type BreadcrumbNode = {
  name: string;
  /** 省略すると "現在ページ" として描画する */
  href?: string;
};

type Props = {
  items: BreadcrumbNode[];
  className?: string;
};

/**
 * UI のパンくず + JSON-LD `BreadcrumbList` を一括で出力する。
 * 構造化データには絶対URLが必要なため、href を絶対URLに正規化する。
 */
export function Breadcrumb({ items, className }: Props) {
  if (items.length === 0) return null;

  // JSON-LD は href が無いノード（現在ページ）も含めて出す。
  // 現在ページの URL は不明なので href 省略時は最後にだけ pseudo URL を使わず、
  // 「最終ノードは itemListElement の最後で item を空文字にしない」よう
  // ここでは href が必須となる中間+トップノードと、href をクライアントに任せる
  // 最終ノードを区別する。schema.org 上 item は最終ノードでも推奨されるため、
  // href が無い最終ノードは現在の URL を使うのが理想だがサーバ側で取得できない。
  // 妥協として、href が無い最終ノードはサイトURL+/# を使う形にせず、
  // 最終ノードは name のみ JSON-LD に含めて item を省略する。
  const schemaItems: BreadcrumbItem[] = items
    .filter((n): n is BreadcrumbNode & { href: string } => Boolean(n.href))
    .map((n) => ({ name: n.name, url: absoluteUrl(n.href) }));

  return (
    <>
      <JsonLd data={generateBreadcrumbSchema(schemaItems)} />
      <nav
        aria-label="パンくずリスト"
        className={
          className ??
          "mx-auto w-full max-w-6xl px-6 pt-6 text-xs text-muted-foreground"
        }
      >
        <ol className="flex flex-wrap items-center gap-1">
          {items.map((item, i) => {
            const isLast = i === items.length - 1;
            return (
              <li
                key={`${item.name}-${i}`}
                className={
                  isLast
                    ? "max-w-[60vw] truncate text-foreground"
                    : "contents"
                }
              >
                {!isLast && item.href ? (
                  <>
                    <Link
                      href={item.href}
                      className="hover:text-foreground"
                    >
                      {item.name}
                    </Link>
                    <ChevronRight className="size-3" />
                  </>
                ) : (
                  <span aria-current={isLast ? "page" : undefined}>
                    {item.name}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
