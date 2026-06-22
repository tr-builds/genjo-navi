"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BUILDING_TYPES,
  HAS_QUOTE_OPTIONS,
  PREFECTURES,
  QuoteFormSchema,
  SIZE_OPTIONS,
  STEP_FIELDS,
  STEP_LABELS,
  WORK_TYPES,
  type QuoteFormValues,
} from "@/lib/validation/quote-form";

const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
const RECAPTCHA_ACTION = "quote_submit";

/** window.grecaptcha の最低限の型 */
declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

/* ==========================================================================
   Props
   ========================================================================== */
type Props = {
  /** comparison ページの FloatingBar 経由で渡された業者slug */
  preselectedCompanies?: string[];
};

/* ==========================================================================
   QuoteForm — マルチステップ + RHF + Zod
   ========================================================================== */
export function QuoteForm({ preselectedCompanies = [] }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(QuoteFormSchema),
    mode: "onTouched",
    defaultValues: {
      prefecture: "",
      city: "",
      size: undefined,
      buildingType: undefined,
      exitDate: "",
      workType: undefined,
      hasQuote: undefined,
      companyName: "",
      contactName: "",
      department: "",
      email: "",
      phone: "",
      message: "",
      agree: false as unknown as true, // RHF requires the literal type post-validation
      selectedCompanies: preselectedCompanies,
    },
  });

  // preselectedCompanies が遅延で来た場合に同期
  useEffect(() => {
    if (preselectedCompanies.length > 0) {
      form.setValue("selectedCompanies", preselectedCompanies);
    }
  }, [preselectedCompanies, form]);

  // reCAPTCHA v3 のスクリプトを動的注入。site key 未設定なら何もしない。
  useEffect(() => {
    if (!RECAPTCHA_SITE_KEY) return;
    const id = "recaptcha-v3-script";
    if (document.getElementById(id)) return;
    const s = document.createElement("script");
    s.id = id;
    s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  }, []);

  const totalSteps = STEP_FIELDS.length;
  const progress = ((step + 1) / totalSteps) * 100;

  async function next() {
    const valid = await form.trigger(STEP_FIELDS[step] as (keyof QuoteFormValues)[]);
    if (valid) setStep((s) => Math.min(totalSteps - 1, s + 1));
  }

  function prev() {
    setStep((s) => Math.max(0, s - 1));
  }

  async function getRecaptchaToken(): Promise<string | undefined> {
    if (!RECAPTCHA_SITE_KEY) return undefined;
    const grecaptcha = window.grecaptcha;
    if (!grecaptcha) {
      throw new Error("ボット検証スクリプトの読込に失敗しました。ページを再読み込みしてください。");
    }
    return await new Promise<string>((resolve, reject) => {
      grecaptcha.ready(async () => {
        try {
          const token = await grecaptcha.execute(RECAPTCHA_SITE_KEY, {
            action: RECAPTCHA_ACTION,
          });
          resolve(token);
        } catch (e) {
          reject(e);
        }
      });
    });
  }

  async function onSubmit(values: QuoteFormValues) {
    setSubmitError(null);
    try {
      const recaptchaToken = await getRecaptchaToken();
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, recaptchaToken }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? "送信に失敗しました。時間をおいて再度お試しください。");
      }
      router.push("/quote/thanks");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "送信に失敗しました。",
      );
    }
  }

  const isLast = step === totalSteps - 1;
  const { isSubmitting } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {/* Step indicator + progress */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {STEP_LABELS.map((label, i) => (
            <StepPill
              key={label}
              index={i}
              label={label}
              state={i < step ? "done" : i === step ? "active" : "pending"}
            />
          ))}
        </div>
        <Progress value={progress} className="block h-1.5 w-full" />
      </div>

      {/* Selected companies pill */}
      {preselectedCompanies.length > 0 && (
        <p className="mt-5 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2 text-xs text-brand">
          比較ページから <span className="font-en font-bold">{preselectedCompanies.length}</span> 社を選択中
        </p>
      )}

      {/* Step content */}
      <div className="mt-6 min-h-[420px]">
        {step === 0 && <StepProperty form={form} />}
        {step === 1 && <StepWork form={form} />}
        {step === 2 && <StepContact form={form} />}
      </div>

      {/* Error message */}
      {submitError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </div>
      )}

      {/* Footer: navigation */}
      <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
        <Button
          type="button"
          variant="outline"
          onClick={prev}
          disabled={step === 0 || isSubmitting}
        >
          <ArrowLeft className="size-4" data-icon="inline-start" />
          戻る
        </Button>
        {isLast ? (
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" data-icon="inline-start" />
                送信中…
              </>
            ) : (
              <>
                <Send className="size-4" data-icon="inline-start" />
                この内容で送信する
              </>
            )}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={next}
            size="lg"
            className="bg-brand text-brand-foreground hover:bg-brand/90"
          >
            次へ進む
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
        )}
      </div>
    </form>
  );
}

/* ==========================================================================
   StepPill — 完了/現在/未着手
   ========================================================================== */
function StepPill({
  index,
  label,
  state,
}: {
  index: number;
  label: string;
  state: "done" | "active" | "pending";
}) {
  return (
    <div className="flex flex-1 items-center gap-2">
      <span
        className={[
          "grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold transition-colors",
          state === "done"
            ? "border-success bg-success text-white"
            : state === "active"
              ? "border-brand bg-brand text-brand-foreground"
              : "border-border bg-background text-muted-foreground",
        ].join(" ")}
      >
        {state === "done" ? <Check className="size-4" /> : index + 1}
      </span>
      <span
        className={[
          "text-xs font-semibold sm:text-sm",
          state === "pending" ? "text-muted-foreground" : "text-foreground",
        ].join(" ")}
      >
        {label}
      </span>
    </div>
  );
}

/* ==========================================================================
   Step 1: 物件情報
   ========================================================================== */
type StepProps = {
  form: ReturnType<typeof useForm<QuoteFormValues>>;
};

function StepProperty({ form }: StepProps) {
  const {
    register,
    control,
    formState: { errors },
  } = form;

  return (
    <FieldGroup>
      <h3 className="text-base font-bold leading-heading text-foreground">
        物件情報
      </h3>

      <Field>
        <FieldLabel htmlFor="prefecture">
          都道府県 <Required />
        </FieldLabel>
        <Controller
          control={control}
          name="prefecture"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="prefecture">
                <SelectValue placeholder="選択してください" />
              </SelectTrigger>
              <SelectContent>
                {PREFECTURES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError errors={[errors.prefecture]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="city">
          市区町村 <Required />
        </FieldLabel>
        <Input
          id="city"
          placeholder="例: 渋谷区"
          autoComplete="address-level2"
          {...register("city")}
        />
        <FieldError errors={[errors.city]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="size">
          物件規模 <Required />
        </FieldLabel>
        <Controller
          control={control}
          name="size"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="size">
                <SelectValue placeholder="選択してください" />
              </SelectTrigger>
              <SelectContent>
                {SIZE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError errors={[errors.size]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="buildingType">
          ビル種別 <Required />
        </FieldLabel>
        <Controller
          control={control}
          name="buildingType"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="buildingType">
                <SelectValue placeholder="選択してください" />
              </SelectTrigger>
              <SelectContent>
                {BUILDING_TYPES.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError errors={[errors.buildingType]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="exitDate">
          退去予定日 <Required />
        </FieldLabel>
        <Input
          id="exitDate"
          type="date"
          inputMode="numeric"
          {...register("exitDate")}
        />
        <FieldError errors={[errors.exitDate]} />
      </Field>
    </FieldGroup>
  );
}

/* ==========================================================================
   Step 2: 工事情報
   ========================================================================== */
function StepWork({ form }: StepProps) {
  const {
    control,
    formState: { errors },
  } = form;

  return (
    <FieldGroup>
      <h3 className="text-base font-bold leading-heading text-foreground">
        工事情報
      </h3>

      <Field>
        <FieldLabel>
          工事区分 <Required />
        </FieldLabel>
        <Controller
          control={control}
          name="workType"
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={field.onChange}
              className="gap-2"
            >
              {WORK_TYPES.map((o) => (
                <RadioCardOption
                  key={o.value}
                  value={o.value}
                  label={o.label}
                  checked={field.value === o.value}
                />
              ))}
            </RadioGroup>
          )}
        />
        <FieldError errors={[errors.workType]} />
      </Field>

      <Field>
        <FieldLabel>
          見積もりは届いていますか？ <Required />
        </FieldLabel>
        <Controller
          control={control}
          name="hasQuote"
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              onValueChange={field.onChange}
              className="gap-2"
            >
              {HAS_QUOTE_OPTIONS.map((o) => (
                <RadioCardOption
                  key={o.value}
                  value={o.value}
                  label={o.label}
                  checked={field.value === o.value}
                />
              ))}
            </RadioGroup>
          )}
        />
        <FieldError errors={[errors.hasQuote]} />
      </Field>
    </FieldGroup>
  );
}

function RadioCardOption({
  value,
  label,
  checked,
}: {
  value: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label
      className={[
        "flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3.5 transition-all",
        checked
          ? "border-brand bg-brand/5"
          : "border-border bg-card hover:border-brand/40 hover:bg-muted/30",
      ].join(" ")}
    >
      <RadioGroupItem value={value} className="sr-only" />
      <span
        aria-hidden
        className={[
          "size-4 shrink-0 rounded-full border-2 transition-colors",
          checked ? "border-brand bg-brand" : "border-input",
        ].join(" ")}
      >
        {checked && (
          <span className="block size-full p-1">
            <span className="block size-full rounded-full bg-brand-foreground" />
          </span>
        )}
      </span>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}

/* ==========================================================================
   Step 3: 連絡先 + その他 + 同意
   ========================================================================== */
function StepContact({ form }: StepProps) {
  const {
    register,
    control,
    formState: { errors },
  } = form;

  return (
    <FieldGroup>
      <h3 className="text-base font-bold leading-heading text-foreground">
        連絡先
      </h3>

      <Field>
        <FieldLabel htmlFor="companyName">
          会社名 <Required />
        </FieldLabel>
        <Input
          id="companyName"
          placeholder="株式会社◯◯"
          autoComplete="organization"
          {...register("companyName")}
        />
        <FieldError errors={[errors.companyName]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="contactName">
          担当者名 <Required />
        </FieldLabel>
        <Input
          id="contactName"
          placeholder="山田 太郎"
          autoComplete="name"
          {...register("contactName")}
        />
        <FieldError errors={[errors.contactName]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="department">部署・役職</FieldLabel>
        <Input
          id="department"
          placeholder="例: 総務部 マネージャー"
          autoComplete="organization-title"
          {...register("department")}
        />
        <FieldError errors={[errors.department]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="email">
          メールアドレス <Required />
        </FieldLabel>
        <Input
          id="email"
          type="email"
          inputMode="email"
          placeholder="contact@example.com"
          autoComplete="email"
          {...register("email")}
        />
        <FieldError errors={[errors.email]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="phone">
          電話番号 <Required />
        </FieldLabel>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          placeholder="03-1234-5678"
          autoComplete="tel"
          {...register("phone")}
        />
        <FieldError errors={[errors.phone]} />
      </Field>

      <h3 className="mt-2 text-base font-bold leading-heading text-foreground">
        その他
      </h3>

      <Field>
        <FieldLabel htmlFor="message">相談したい内容（任意）</FieldLabel>
        <Textarea
          id="message"
          rows={4}
          placeholder="現状の見積金額、退去までのスケジュール、特に重視したい点など"
          {...register("message")}
        />
        <FieldError errors={[errors.message]} />
      </Field>

      <Field>
        <Controller
          control={control}
          name="agree"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card p-3 text-sm">
              <Checkbox
                checked={!!field.value}
                onCheckedChange={(v) => field.onChange(v === true)}
                aria-invalid={!!errors.agree}
              />
              <span className="leading-snug">
                <Link
                  href="/privacy"
                  className="text-brand underline underline-offset-2"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  プライバシーポリシー
                </Link>
                に同意します <Required />
              </span>
            </label>
          )}
        />
        <FieldError errors={[errors.agree]} />
      </Field>
    </FieldGroup>
  );
}

function Required() {
  return (
    <span
      className="ml-1 inline-block rounded bg-destructive/10 px-1.5 py-0 text-[10px] font-bold text-destructive"
      aria-label="必須"
    >
      必須
    </span>
  );
}
