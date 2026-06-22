"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      aria-label={isDark ? "ライトモードに切替" : "ダークモードに切替"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={[
        "relative grid size-9 place-items-center overflow-hidden rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      ].join(" ")}
    >
      <Sun
        className={[
          "size-4 transition-all duration-300",
          isDark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100",
        ].join(" ")}
      />
      <Moon
        className={[
          "absolute size-4 transition-all duration-300",
          isDark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0",
        ].join(" ")}
      />
    </button>
  );
}
