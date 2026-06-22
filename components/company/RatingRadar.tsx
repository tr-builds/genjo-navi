import type { CompanyRatingDetail } from "@/types";

const AXES: {
  key: keyof CompanyRatingDetail;
  label: string;
}[] = [
  { key: "cost", label: "コスト" },
  { key: "speed", label: "スピード" },
  { key: "expertise", label: "専門性" },
  { key: "support", label: "サポート" },
  { key: "results", label: "実績" },
];

const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 110;
const STEP = RADIUS / 5;

/** -90° 起点で 72° 等間隔（時計回り）。 */
function pointOnAxis(index: number, value: number): { x: number; y: number } {
  const angle = (-90 + index * 72) * (Math.PI / 180);
  const r = (value / 5) * RADIUS;
  return {
    x: CENTER + r * Math.cos(angle),
    y: CENTER + r * Math.sin(angle),
  };
}

function labelPosition(index: number): {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
} {
  const angle = (-90 + index * 72) * (Math.PI / 180);
  const r = RADIUS + 22;
  const x = CENTER + r * Math.cos(angle);
  const y = CENTER + r * Math.sin(angle);
  const anchor: "start" | "middle" | "end" =
    Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end";
  return { x, y, anchor };
}

export function RatingRadar({
  detail,
  ariaLabel = "業者の評価レーダーチャート",
}: {
  detail: CompanyRatingDetail;
  ariaLabel?: string;
}) {
  const valuePoints = AXES.map((a, i) => pointOnAxis(i, detail[a.key]));
  const valuePolygon = valuePoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <figure className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={ariaLabel}
        className="h-auto w-full max-w-[360px]"
      >
        {/* 同心 5 段の背景ペンタゴン */}
        {[1, 2, 3, 4, 5].map((step) => {
          const pts = AXES.map((_, i) => pointOnAxis(i, step))
            .map((p) => `${p.x},${p.y}`)
            .join(" ");
          return (
            <polygon
              key={step}
              points={pts}
              fill="none"
              stroke="hsl(var(--border, 220 13% 91%))"
              strokeWidth={1}
              opacity={step === 5 ? 0.9 : 0.55}
            />
          );
        })}

        {/* 軸 */}
        {AXES.map((_, i) => {
          const end = pointOnAxis(i, 5);
          return (
            <line
              key={i}
              x1={CENTER}
              y1={CENTER}
              x2={end.x}
              y2={end.y}
              stroke="hsl(var(--border, 220 13% 91%))"
              strokeWidth={1}
              opacity={0.75}
            />
          );
        })}

        {/* 値ポリゴン */}
        <polygon
          points={valuePolygon}
          fill="rgb(245 158 11 / 0.18)"
          stroke="rgb(245 158 11)"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {/* 値の頂点ドット */}
        {valuePoints.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={4}
            fill="rgb(30 58 95)"
            stroke="white"
            strokeWidth={1.5}
          />
        ))}

        {/* ラベル + 数値 */}
        {AXES.map((a, i) => {
          const pos = labelPosition(i);
          return (
            <g key={a.key}>
              <text
                x={pos.x}
                y={pos.y - 4}
                textAnchor={pos.anchor}
                fontSize={11}
                fontWeight={700}
                fill="currentColor"
                className="fill-foreground"
              >
                {a.label}
              </text>
              <text
                x={pos.x}
                y={pos.y + 10}
                textAnchor={pos.anchor}
                fontSize={11}
                fontWeight={600}
                className="fill-brand-accent font-en"
              >
                {detail[a.key].toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* スケール表示（5/4/3） */}
        {[5, 4, 3].map((step) => (
          <text
            key={step}
            x={CENTER + 4}
            y={CENTER - step * STEP + 3}
            fontSize={9}
            className="fill-muted-foreground font-en"
          >
            {step}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        5項目を5点満点で評価
      </figcaption>
    </figure>
  );
}
