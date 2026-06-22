"use client";

import { useState } from "react";
import { Check, Link as LinkIcon } from "lucide-react";

type Props = {
  url: string;
  title: string;
};

export function ArticleShare({ url, title }: Props) {
  const [copied, setCopied] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const shareLinks = [
    {
      label: "X (Twitter)",
      href: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      icon: XIcon,
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      icon: FacebookIcon,
    },
    {
      label: "LINE",
      href: `https://social-plugins.line.me/lineit/share?url=${encodedUrl}`,
      icon: LineIcon,
    },
  ];

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* noop */
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-muted-foreground">
        シェアする
      </span>
      {shareLinks.map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label} でシェア`}
          className="grid size-9 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-brand hover:bg-brand/5 hover:text-brand"
        >
          <Icon className="size-4" />
        </a>
      ))}
      <button
        type="button"
        onClick={copyToClipboard}
        aria-label="URLをコピー"
        className={[
          "grid size-9 place-items-center rounded-full border transition-colors",
          copied
            ? "border-success bg-success/10 text-success"
            : "border-border bg-background text-muted-foreground hover:border-brand hover:bg-brand/5 hover:text-brand",
        ].join(" ")}
      >
        {copied ? <Check className="size-4" /> : <LinkIcon className="size-4" />}
      </button>
      {copied && (
        <span className="text-xs font-semibold text-success">コピーしました</span>
      )}
    </div>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M18.244 2H21l-6.54 7.47L22 22h-6.777l-4.79-6.263L4.8 22H2.044l7.02-8.02L2 2h6.91l4.33 5.73L18.244 2Zm-1.186 18h1.86L7.05 4H5.08l11.978 16Z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.7c0-.9.3-1.6 1.6-1.6h1.7V4.3c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.5H7.6V14h2.8v8h3.1Z" />
    </svg>
  );
}

function LineIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12 2C6.48 2 2 5.92 2 10.74c0 4.33 3.7 7.95 8.69 8.63.34.07.8.22.92.51.11.27.07.68.04.95l-.15.92c-.05.27-.22 1.06.92.58 1.14-.48 6.13-3.62 8.36-6.19C21.5 14.63 22 12.78 22 10.74 22 5.92 17.52 2 12 2Z" />
    </svg>
  );
}
