"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            aria-label="メニューを開く"
            className="grid size-9 place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
          >
            <Menu className="size-5" />
          </button>
        }
      />
      <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto">
        <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-4 py-3">
          <SheetTitle className="text-base font-bold">メニュー</SheetTitle>
          <SheetClose
            render={
              <button
                type="button"
                aria-label="メニューを閉じる"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            }
          />
        </SheetHeader>

        <nav className="px-4 py-4">
          <ul className="space-y-1">
            {NAV_ITEMS.map(({ href, label, description, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors hover:bg-muted"
                >
                  <span className="grid size-9 place-items-center rounded-md bg-brand/10 text-brand">
                    <Icon className="size-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold text-foreground">
                      {label}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {description}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-border px-4 py-4">
          <Button
            render={<Link href="/quote" onClick={() => setOpen(false)} />}
            size="lg"
            className="w-full bg-brand-accent text-brand-accent-foreground shadow-card hover:bg-brand-accent/90"
          >
            無料一括見積もり
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
          <div className="mt-4 flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
            <span className="text-xs font-semibold text-muted-foreground">
              表示モード
            </span>
            <ThemeToggle />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
