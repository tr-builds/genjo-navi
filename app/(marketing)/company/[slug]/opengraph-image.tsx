import { ImageResponse } from "next/og";

import { COMPANIES, getCompanyBySlug } from "@/lib/companies";
import { getCompanyReview } from "@/lib/company-mdx";

export const alt = "業者レビュー｜原状回復ナビ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* SSG: companies.json + content/companies の積集合のみ事前生成 */
export async function generateStaticParams() {
  return COMPANIES.map((c) => ({ slug: c.slug }));
}

const BRAND = "#1e3a5f";
const ACCENT = "#f59e0b";
const SUCCESS = "#059669";
const TEXT_MUTED = "#cbd5e1";

const LOGO_PALETTE = [
  "#1e3a5f", "#ea580c", "#059669", "#7c3aed", "#dc2626",
  "#0891b2", "#0ea5e9", "#f59e0b", "#475569", "#be185d",
];
function logoBgFromId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return LOGO_PALETTE[Math.abs(h) % LOGO_PALETTE.length];
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await getCompanyBySlug(slug);
  if (!company) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: BRAND,
            color: "white",
            fontSize: 64,
            fontWeight: 800,
          }}
        >
          原状回復ナビ
        </div>
      ),
      { ...size },
    );
  }
  const review = await getCompanyReview(slug);
  const tagline = review?.ogTagline ?? company.description.slice(0, 60);
  const logoBg = logoBgFromId(company.id);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: `linear-gradient(135deg, ${BRAND} 0%, #2c4f7e 100%)`,
          padding: 64,
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        {/* ヘッダ */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            color: TEXT_MUTED,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 32,
                background: ACCENT,
                color: "#1e3a5f",
                borderRadius: 8,
                fontWeight: 800,
                fontSize: 18,
              }}
            >
              現
            </span>
            <span style={{ color: "white", fontWeight: 700 }}>原状回復ナビ</span>
            <span>/ 業者レビュー</span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 16px",
              background: "rgba(245,158,11,0.15)",
              border: `1px solid ${ACCENT}`,
              borderRadius: 999,
              color: ACCENT,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {company.pricingModel}
          </div>
        </div>

        {/* メイン */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 32,
            marginTop: 60,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 140,
              height: 140,
              background: logoBg,
              borderRadius: 24,
              fontSize: 64,
              fontWeight: 800,
              color: "white",
              flexShrink: 0,
            }}
          >
            {company.name[0]}
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div
              style={{
                display: "flex",
                fontSize: 64,
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: -1,
              }}
            >
              {company.name}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 16,
                fontSize: 28,
                color: TEXT_MUTED,
                lineHeight: 1.4,
              }}
            >
              {tagline}
            </div>
          </div>
        </div>

        {/* メトリクス3つ */}
        <div
          style={{
            display: "flex",
            gap: 20,
            marginTop: "auto",
          }}
        >
          <Metric label="総合評価" value={company.rating.toFixed(1)} suffix=" / 5" color={ACCENT} />
          <Metric
            label="平均削減率"
            value={`${company.averageReductionRate}`}
            suffix="%"
            color={SUCCESS}
          />
          <Metric
            label="累計実績"
            value={company.totalCases.toLocaleString()}
            suffix="件"
            color="white"
          />
        </div>
      </div>
    ),
    { ...size },
  );
}

function Metric({
  label,
  value,
  suffix,
  color,
}: {
  label: string;
  value: string;
  suffix: string;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        padding: "20px 28px",
        background: "rgba(255,255,255,0.08)",
        border: "1px solid rgba(255,255,255,0.18)",
        borderRadius: 16,
      }}
    >
      <div style={{ display: "flex", fontSize: 18, color: TEXT_MUTED }}>
        {label}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          marginTop: 6,
          color,
          fontWeight: 800,
        }}
      >
        <span style={{ fontSize: 56, lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: 22, marginLeft: 4 }}>{suffix}</span>
      </div>
    </div>
  );
}
