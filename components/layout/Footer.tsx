import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

type FooterGroup = {
  heading: string;
  links: { href: string; label: string }[];
};

const GROUPS: FooterGroup[] = [
  {
    heading: "サービス案内",
    links: [
      { href: "/about", label: "原状回復ナビとは" },
      { href: "/about/editorial", label: "編集方針" },
    ],
  },
  {
    heading: "コンテンツ",
    links: [
      { href: "/tool/calculator", label: "費用相場" },
      { href: "/company", label: "業者比較" },
      { href: "/column", label: "コラム" },
      { href: "/column/case", label: "削減事例" },
    ],
  },
  {
    heading: "ガイド",
    links: [
      { href: "/column/basic/move-out-flow", label: "退去の流れ" },
      { href: "/column/reduce", label: "減額方法" },
      { href: "/column/contract", label: "契約注意点" },
    ],
  },
  {
    heading: "運営者情報",
    links: [
      { href: "/company-info", label: "会社概要" },
      { href: "/contact", label: "お問い合わせ" },
      { href: "/privacy", label: "プライバシーポリシー" },
      { href: "/terms", label: "利用規約" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-secondary/40">
      <div className="mx-auto w-full max-w-6xl px-6 py-14">
        {/* Top row: logo + CTA */}
        <div className="flex flex-col gap-6 border-b border-border/60 pb-10 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="flex items-center" aria-label="原状回復ナビ TOP">
            <Image
              src="/logo.png"
              alt="原状回復ナビ"
              width={2106}
              height={747}
              sizes="(max-width: 640px) 160px, 180px"
              className="h-12 w-auto sm:h-14"
            />
          </Link>
          <Button
            render={<Link href="/quote" />}
            className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
          >
            無料一括見積もり
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
        </div>

        {/* 4-column group */}
        <div className="grid gap-10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                {group.heading}
              </p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom row: copyright */}
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} 原状回復ナビ
            <span className="ml-2 font-en">genjo-navi.jp</span>
          </p>
          <p className="font-en">
            Built with Next.js · Tailwind CSS · shadcn/ui
          </p>
        </div>
      </div>
    </footer>
  );
}
