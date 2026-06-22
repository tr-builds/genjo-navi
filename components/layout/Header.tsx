"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";
import { MobileNav } from "./MobileNav";
import { NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";

export function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    // ヒステリシス: 64px を超えたら scrolled、16px を下回ったら戻す。
    // 単一閾値だと境界で頻繁にトグルしてヘッダーが震える。
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 16 : y > 64));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={[
        "sticky top-0 z-40 w-full border-b backdrop-blur transition-[background-color,border-color,box-shadow] duration-200",
        scrolled
          ? "border-border/80 bg-background/90 shadow-sm"
          : "border-border/60 bg-background/70",
      ].join(" ")}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Logo */}
        <Link
          href="/"
          className="flex shrink-0 items-center"
          aria-label="原状回復ナビ TOP"
        >
          <Image
            src="/logo.png"
            alt="原状回復ナビ"
            width={2106}
            height={747}
            sizes="(max-width: 640px) 160px, 200px"
            className="h-14 w-auto sm:h-16"
          />
        </Link>

        {/* Center: Desktop navigation */}
        <NavigationMenu className="hidden lg:flex">
          <NavigationMenuList className="gap-1">
            {NAV_ITEMS.map(({ href, label }) => (
              <NavigationMenuItem key={href}>
                <NavigationMenuLink
                  render={
                    <Link
                      href={href}
                      className="px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {label}
                    </Link>
                  }
                />
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>

        {/* Right: Theme toggle + CTA + mobile burger */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="hidden sm:grid" />
          <Button
            render={<Link href="/quote" />}
            className="hidden bg-brand-accent text-brand-accent-foreground shadow-sm hover:bg-brand-accent/90 sm:inline-flex"
          >
            無料一括見積もり
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
