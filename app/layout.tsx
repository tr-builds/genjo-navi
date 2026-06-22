import type { Metadata } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Analytics } from "@/components/shared/Analytics";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_NAME_ALT,
  SITE_URL,
} from "@/lib/seo";

const notoSansJp = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME}｜オフィス原状回復・B工事の比較メディア`,
    template: `%s｜${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  keywords: [
    "原状回復",
    "B工事",
    "オフィス退去",
    "減額交渉",
    "原状回復費",
    "比較",
    "見積もり",
  ],
  authors: [{ name: `${SITE_NAME}編集部`, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: "website",
    locale: "ja_JP",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME}｜オフィス原状回復・B工事の比較メディア`,
    description: SITE_DESCRIPTION,
    images: [{ url: "/og/top.png", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME}｜オフィス原状回復・B工事の比較メディア`,
    description: SITE_DESCRIPTION,
    images: ["/og/top.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    // Google Search Console の "google-site-verification" メタタグ用
    // env 未設定なら出力しない
    google: process.env.GSC_VERIFICATION_TOKEN,
  },
  other: {
    "format-detection": "telephone=no,address=no,email=no",
    "site-name-alt": SITE_NAME_ALT,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      suppressHydrationWarning
      className={`${notoSansJp.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
