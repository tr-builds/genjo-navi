"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building,
  ClipboardCheck,
  Clock,
  FileSignature,
  Flame,
  Gauge,
  HardHat,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  TrendingDown,
  Trophy,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { COMPANIES } from "@/lib/companies";
import type { Company, CompanyScale } from "@/types";

/* ==========================================================================
   質問定義
   ========================================================================== */
type Status = "planning" | "notified" | "quote" | "urgent";
type Size = "small" | "medium" | "large" | "xlarge";
type Priority = "cost" | "speed" | "expertise" | "support";

type Answers = {
  status: Status | null;
  size: Size | null;
  priority: Priority | null;
};

type Option<T extends string> = {
  value: T;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
};

const STATUS_OPTIONS: Option<Status>[] = [
  { value: "planning", label: "まだ検討中", hint: "情報収集の段階", icon: ClipboardCheck },
  { value: "notified", label: "解約通知済", hint: "退去日が確定", icon: FileSignature },
  { value: "quote", label: "見積届いた", hint: "金額の妥当性を確認したい", icon: Gauge },
  { value: "urgent", label: "工事直前", hint: "残り90日未満", icon: Flame },
];

const SIZE_OPTIONS: Option<Size>[] = [
  { value: "small", label: "50坪未満", hint: "小規模オフィス", icon: Building },
  { value: "medium", label: "50〜100坪", hint: "中規模オフィス", icon: Building },
  { value: "large", label: "100〜300坪", hint: "中堅本社規模", icon: Building },
  { value: "xlarge", label: "300坪以上", hint: "大規模・複数フロア", icon: Building },
];

const PRIORITY_OPTIONS: Option<Priority>[] = [
  { value: "cost", label: "コスト削減", hint: "とにかく安く", icon: Wallet },
  { value: "speed", label: "スピード", hint: "短納期・即対応", icon: Zap },
  { value: "expertise", label: "専門性", hint: "実績・査定の精度", icon: HardHat },
  { value: "support", label: "サポート", hint: "契約から完了まで一貫", icon: Users },
];

type Question<T extends string> = {
  id: keyof Answers;
  title: string;
  description: string;
  options: Option<T>[];
};

const QUESTIONS: [
  Question<Status>,
  Question<Size>,
  Question<Priority>,
] = [
  {
    id: "status",
    title: "Q1. 退去の状況は？",
    description: "今どこまで進んでいるかを教えてください。",
    options: STATUS_OPTIONS,
  },
  {
    id: "size",
    title: "Q2. 物件の規模は？",
    description: "対象オフィスの坪数を選んでください。",
    options: SIZE_OPTIONS,
  },
  {
    id: "priority",
    title: "Q3. もっとも重視するのは？",
    description: "案件で優先したい価値観を1つ選んでください。",
    options: PRIORITY_OPTIONS,
  },
];

/* ==========================================================================
   診断ロジック（簡易スコアリング、後で精緻化前提）
   ========================================================================== */
const SIZE_TO_SCALE: Record<Size, CompanyScale> = {
  small: "小規模",
  medium: "中規模",
  large: "大規模",
  xlarge: "大規模",
};

const FAST_SLUGS = ["hotel", "bravo"];
const SUPPORT_SLUGS = ["alpha", "echo", "foxtrot"];
const EXPERTISE_SLUGS = ["delta", "alpha", "echo"];

function scoreCompany(c: Company, a: Answers): number {
  let s = c.rating * 10; // 評価ベース 41〜49点

  // Priority weighting
  switch (a.priority) {
    case "cost":
      s += c.averageReductionRate; // up to +35
      break;
    case "speed":
      if (FAST_SLUGS.includes(c.slug)) s += 30;
      break;
    case "expertise":
      s += Math.min(30, c.totalCases / 70);
      if (EXPERTISE_SLUGS.includes(c.slug)) s += 10;
      break;
    case "support":
      if (SUPPORT_SLUGS.includes(c.slug)) s += 30;
      break;
  }

  // Size match
  if (a.size && c.scales.includes(SIZE_TO_SCALE[a.size])) s += 20;

  // Status modifiers
  if (a.status === "urgent" && FAST_SLUGS.includes(c.slug)) s += 15;
  if (a.status === "quote" && c.averageReductionRate >= 30) s += 10;

  return s;
}

function getRecommendations(answers: Answers): Company[] {
  return [...COMPANIES]
    .map((c) => ({ c, score: scoreCompany(c, answers) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.c);
}

/* ==========================================================================
   QuickDiagnosis
   ========================================================================== */
const TOTAL_QUESTIONS = QUESTIONS.length;

export function QuickDiagnosis() {
  const [step, setStep] = useState(0); // 0..QUESTIONS.length, last index = result
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Answers>({
    status: null,
    size: null,
    priority: null,
  });

  const isResult = step >= TOTAL_QUESTIONS;
  const progress = isResult ? 100 : ((step + 1) / TOTAL_QUESTIONS) * 100;

  const recommendations = useMemo(
    () => (isResult ? getRecommendations(answers) : []),
    [isResult, answers],
  );

  function setAnswer<K extends keyof Answers>(key: K, value: Answers[K]) {
    setAnswers((a) => ({ ...a, [key]: value }));
    // 自動で次へ進む（3秒診断のリズム）
    setDirection(1);
    setTimeout(() => setStep((s) => s + 1), 200);
  }

  function goBack() {
    if (step === 0) return;
    setDirection(-1);
    setStep((s) => s - 1);
  }

  function reset() {
    setDirection(-1);
    setAnswers({ status: null, size: null, priority: null });
    setStep(0);
  }

  return (
    <Card className="border-0 ring-1 ring-border shadow-card">
      <CardHeader className="gap-3 border-b border-border pb-4">
        <div className="flex items-center justify-between gap-3">
          <Badge className="bg-brand-accent text-brand-accent-foreground">
            <Sparkles className="size-3" />
            3秒診断
          </Badge>
          <span className="font-en text-xs font-semibold text-muted-foreground">
            {isResult
              ? "完了"
              : `${step + 1} / ${TOTAL_QUESTIONS}`}
          </span>
        </div>
        <Progress value={progress} className="block h-1.5 w-full" />
      </CardHeader>

      <CardContent className="min-h-[340px] py-6">
        <AnimatePresence mode="wait" initial={false}>
          {isResult ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
            >
              <ResultView companies={recommendations} answers={answers} />
            </motion.div>
          ) : (
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: 30 * direction }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 * direction }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <QuestionView
                question={QUESTIONS[step]}
                value={answers[QUESTIONS[step].id]}
                onSelect={(v) => setAnswer(QUESTIONS[step].id, v as Status & Size & Priority)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-border pt-4">
        {isResult ? (
          <>
            <Button variant="outline" size="sm" onClick={reset}>
              <RefreshCw className="size-3.5" data-icon="inline-start" />
              再診断する
            </Button>
            <Button
              render={<Link href="/quote" />}
              size="sm"
              className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
            >
              <Send className="size-3.5" data-icon="inline-start" />
              一括見積もり
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={goBack}
              disabled={step === 0}
            >
              <ArrowLeft className="size-3.5" data-icon="inline-start" />
              戻る
            </Button>
            <p className="text-xs text-muted-foreground">
              選ぶと自動で次へ進みます
            </p>
          </>
        )}
      </CardFooter>
    </Card>
  );
}

/* ==========================================================================
   QuestionView — 1問1画面
   ========================================================================== */
function QuestionView<T extends string>({
  question,
  value,
  onSelect,
}: {
  question: Question<T>;
  value: T | null;
  onSelect: (v: T) => void;
}) {
  return (
    <div>
      <h3 className="text-lg font-bold leading-heading text-foreground sm:text-xl">
        {question.title}
      </h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {question.description}
      </p>

      <RadioGroup
        value={value ?? undefined}
        onValueChange={(v) => onSelect(v as T)}
        className="mt-5 grid gap-2 sm:grid-cols-2"
      >
        {question.options.map((opt) => (
          <OptionCard
            key={opt.value}
            option={opt}
            checked={value === opt.value}
          />
        ))}
      </RadioGroup>
    </div>
  );
}

function OptionCard<T extends string>({
  option,
  checked,
}: {
  option: Option<T>;
  checked: boolean;
}) {
  const Icon = option.icon;
  return (
    <label
      className={[
        "group/opt relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all",
        checked
          ? "border-brand bg-brand/5 shadow-sm"
          : "border-border bg-card hover:border-brand/40 hover:bg-muted/30",
      ].join(" ")}
    >
      <RadioGroupItem value={option.value} className="sr-only" />
      <span
        className={[
          "grid size-9 shrink-0 place-items-center rounded-lg transition-colors",
          checked
            ? "bg-brand text-brand-foreground"
            : "bg-muted text-muted-foreground group-hover/opt:bg-brand/10 group-hover/opt:text-brand",
        ].join(" ")}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-bold text-foreground">
          {option.label}
        </span>
        <span className="block text-[11px] text-muted-foreground">
          {option.hint}
        </span>
      </span>
      <span
        aria-hidden
        className={[
          "absolute right-3 top-3 size-4 rounded-full border-2 transition-all",
          checked ? "border-brand bg-brand" : "border-border",
        ].join(" ")}
      >
        {checked && (
          <span className="absolute inset-0 grid place-items-center text-brand-foreground">
            <span className="block size-1.5 rounded-full bg-white" />
          </span>
        )}
      </span>
    </label>
  );
}

/* ==========================================================================
   ResultView — おすすめ業者TOP3 + サマリ
   ========================================================================== */
const PRIORITY_LABELS: Record<Priority, string> = {
  cost: "コスト削減",
  speed: "スピード",
  expertise: "専門性",
  support: "サポート",
};

function ResultView({
  companies,
  answers,
}: {
  companies: Company[];
  answers: Answers;
}) {
  const priorityLabel = answers.priority
    ? PRIORITY_LABELS[answers.priority]
    : "総合";

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl bg-brand/5 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-brand-foreground">
          <Trophy className="size-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-brand-accent">診断結果</p>
          <p className="mt-0.5 text-sm font-bold text-foreground">
            「{priorityLabel}」を重視するあなたに最適な3社
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            ※ 提携10社の実績データを元にスコアリングした参考結果です
          </p>
        </div>
      </div>

      <ol className="space-y-2.5">
        {companies.map((c, i) => (
          <ResultItem key={c.id} rank={i + 1} company={c} />
        ))}
      </ol>
    </div>
  );
}

const RANK_BADGE: Record<number, string> = {
  1: "bg-gradient-to-br from-yellow-300 to-amber-500 text-amber-950",
  2: "bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900",
  3: "bg-gradient-to-br from-orange-300 to-amber-700 text-orange-950",
};

function ResultItem({ rank, company }: { rank: number; company: Company }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-card">
      <span
        className={[
          "grid size-10 shrink-0 place-items-center rounded-full font-en text-sm font-bold",
          RANK_BADGE[rank] ?? "bg-brand text-brand-foreground",
        ].join(" ")}
      >
        #{rank}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/company/${company.slug}`}
          className="block truncate text-sm font-bold text-foreground transition-colors hover:text-brand"
        >
          {company.name}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-0.5">
            <Star className="size-3 fill-brand-accent text-brand-accent" />
            <span className="font-en font-semibold text-foreground">
              {company.rating.toFixed(1)}
            </span>
          </span>
          <span className="inline-flex items-center gap-0.5 text-success">
            <TrendingDown className="size-3" />
            <span className="font-en font-bold">
              {company.averageReductionRate}%
            </span>
          </span>
          <span className="inline-flex items-center gap-0.5">
            <Clock className="size-3" />
            <span className="font-en">
              {company.totalCases.toLocaleString()}件
            </span>
          </span>
        </div>
      </div>
      <Button
        render={<Link href={`/company/${company.slug}`} />}
        variant="outline"
        size="xs"
        className="hidden sm:inline-flex"
      >
        詳細
        <ArrowRight className="size-3" data-icon="inline-end" />
      </Button>
    </li>
  );
}
