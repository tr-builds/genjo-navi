"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building,
  Clock,
  MapPin,
  Sparkles,
  Timer,
  TrendingDown,
  Trophy,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Size = "small" | "medium" | "large";
type Priority = "cost" | "quality" | "speed";
type Area = "tokyo" | "kanto" | "nation";

type Option<T extends string> = {
  value: T;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
};

const SIZES: Option<Size>[] = [
  { value: "small", label: "〜20坪", hint: "小規模", icon: Building },
  { value: "medium", label: "20〜100坪", hint: "中規模", icon: Building },
  { value: "large", label: "100坪〜", hint: "大規模", icon: Building },
];

const PRIORITIES: Option<Priority>[] = [
  { value: "cost", label: "とにかく安く", hint: "減額交渉", icon: TrendingDown },
  { value: "quality", label: "品質重視", hint: "トラブル回避", icon: Trophy },
  { value: "speed", label: "急ぎたい", hint: "スピード対応", icon: Timer },
];

const AREAS: Option<Area>[] = [
  { value: "tokyo", label: "東京23区", hint: "都心", icon: MapPin },
  { value: "kanto", label: "首都圏", hint: "埼玉千葉神奈川", icon: MapPin },
  { value: "nation", label: "全国", hint: "その他", icon: MapPin },
];

type Recommendation = {
  rank: number;
  name: string;
  badge: string;
  strengths: string[];
  reductionRate: string;
  responseTime: string;
};

const RECS: Record<Priority, Recommendation> = {
  cost: {
    rank: 1,
    name: "ベストB工事",
    badge: "減額実績No.1",
    strengths: ["平均38%の減額実績", "相見積テンプレ提供", "成果報酬プラン有"],
    reductionRate: "平均38%",
    responseTime: "翌営業日",
  },
  quality: {
    rank: 1,
    name: "原状回復パートナーズ",
    badge: "総合満足度No.1",
    strengths: ["大規模案件1,200件超", "専任PM制度", "工事区分の適正判定◎"],
    reductionRate: "平均27%",
    responseTime: "当日中",
  },
  speed: {
    rank: 1,
    name: "クイックリフォーム",
    badge: "最短3日着工",
    strengths: ["24時間受付", "最短3日着工", "緊急対応エリア全国"],
    reductionRate: "平均22%",
    responseTime: "2時間以内",
  },
};

export function DiagnosisWidget() {
  const [size, setSize] = useState<Size | null>(null);
  const [priority, setPriority] = useState<Priority | null>(null);
  const [area, setArea] = useState<Area | null>(null);

  const completed = size && priority && area;
  const rec = useMemo(() => (priority ? RECS[priority] : null), [priority]);

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
      <div className="flex items-center gap-2">
        <Badge className="bg-brand-accent text-brand-accent-foreground">
          <Sparkles className="size-3" />
          3秒診断
        </Badge>
        <p className="text-xs font-medium text-muted-foreground">
          選択するだけ・登録不要
        </p>
      </div>
      <h3 className="mt-3 text-xl font-bold text-foreground sm:text-2xl">
        3秒であなたに最適な業者がわかる
      </h3>

      <div className="mt-6 space-y-5">
        <QuestionGroup
          label="Q1. オフィスの規模は？"
          options={SIZES}
          value={size}
          onChange={setSize}
        />
        <QuestionGroup
          label="Q2. 何を優先しますか？"
          options={PRIORITIES}
          value={priority}
          onChange={setPriority}
        />
        <QuestionGroup
          label="Q3. 物件の所在エリアは？"
          options={AREAS}
          value={area}
          onChange={setArea}
        />
      </div>

      <div className="mt-6 rounded-xl border border-dashed border-border bg-muted/40 p-5">
        {completed && rec ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge className="bg-brand text-brand-foreground">
                <Trophy className="size-3" />
                診断結果
              </Badge>
              <span className="text-xs font-semibold text-brand-accent">
                {rec.badge}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">あなたに最適</p>
                <p className="font-en text-3xl font-bold text-brand">
                  #{rec.rank}
                  <span className="ml-2 font-sans text-lg text-foreground">
                    {rec.name}
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">平均減額</p>
                <p className="font-en text-xl font-bold text-success">
                  {rec.reductionRate}
                </p>
              </div>
            </div>
            <ul className="grid gap-1.5 text-sm text-foreground">
              {rec.strengths.map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-brand/10 text-brand">
                    <ArrowRight className="size-2.5" />
                  </span>
                  {s}
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2 rounded-lg bg-background p-3 text-xs text-muted-foreground">
              <Clock className="size-4 text-brand" />
              初回返答の目安: <span className="font-en font-semibold text-foreground">{rec.responseTime}</span>
            </div>
            <Button
              render={<Link href="/quote" />}
              size="lg"
              className="w-full bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
            >
              この業者に無料で見積もりを依頼
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Sparkles className="size-4 text-brand-accent" />
            3つの質問に答えると、あなたに最適な業者を表示します
          </div>
        )}
      </div>
    </div>
  );
}

function QuestionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-foreground">{label}</p>
      <div className="grid grid-cols-3 gap-2">
        {options.map(({ value: v, label: l, hint, icon: Icon }) => {
          const active = value === v;
          return (
            <button
              key={v}
              type="button"
              onClick={() => onChange(v)}
              className={[
                "group flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition",
                active
                  ? "border-brand bg-brand/5 text-brand shadow-sm"
                  : "border-border bg-background text-foreground hover:border-brand/40 hover:bg-muted/40",
              ].join(" ")}
              aria-pressed={active}
            >
              <Icon
                className={[
                  "size-4 transition",
                  active ? "text-brand" : "text-muted-foreground",
                ].join(" ")}
              />
              <span className="text-xs font-semibold leading-tight">{l}</span>
              <span className="text-[10px] leading-tight text-muted-foreground">
                {hint}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
