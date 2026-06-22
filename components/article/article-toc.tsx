"use client";

import { useEffect, useState } from "react";
import { List } from "lucide-react";

export type TocItem = {
  id: string;
  title: string;
  children?: TocItem[];
};

export function ArticleToc({
  items,
  title = "目次",
}: {
  items: TocItem[];
  title?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const flat: string[] = [];
    items.forEach((i) => {
      flat.push(i.id);
      i.children?.forEach((c) => flat.push(c.id));
    });
    const elements = flat
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="目次"
      className="rounded-2xl border border-border bg-card p-5 text-sm"
    >
      <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-foreground">
        <List className="size-3.5 text-brand" />
        {title}
      </p>
      <ol className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id}>
            <TocLink id={item.id} title={item.title} active={activeId === item.id} />
            {item.children && item.children.length > 0 && (
              <ol className="mt-1 space-y-1 border-l border-border/70 pl-3">
                {item.children.map((child) => (
                  <li key={child.id}>
                    <TocLink
                      id={child.id}
                      title={child.title}
                      active={activeId === child.id}
                      sub
                    />
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function TocLink({
  id,
  title,
  active,
  sub = false,
}: {
  id: string;
  title: string;
  active: boolean;
  sub?: boolean;
}) {
  return (
    <a
      href={`#${id}`}
      className={[
        "block rounded px-2 py-1 leading-tight-ja transition-colors",
        sub ? "text-xs" : "text-sm font-medium",
        active
          ? "bg-brand/10 text-brand"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      ].join(" ")}
    >
      {title}
    </a>
  );
}
