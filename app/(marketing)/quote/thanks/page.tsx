import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, Clock, Mail } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "送信完了",
  description: "一括見積もり依頼を受け付けました。担当者より1営業日以内にご連絡いたします。",
  robots: { index: false, follow: false },
};

export default function ThanksPage() {
  return (
    <main className="border-t border-border/60 bg-secondary/30 py-16 md:py-24">
      <div className="mx-auto w-full max-w-2xl px-6">
        <Card className="border-0 shadow-card">
          <CardContent className="flex flex-col items-center gap-5 px-6 py-10 text-center sm:px-10 sm:py-14">
            <span className="grid size-16 place-items-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-9" />
            </span>
            <Badge className="bg-success/15 text-success hover:bg-success/15">
              送信完了
            </Badge>
            <h1 className="text-2xl font-bold leading-heading text-foreground sm:text-3xl">
              ご依頼ありがとうございました
            </h1>
            <p className="max-w-md text-sm leading-body text-muted-foreground sm:text-base">
              一括見積もり依頼を受け付けました。
              <br className="hidden sm:block" />
              ご入力いただいたメールアドレス宛に、
              <strong className="font-bold text-foreground">1営業日以内</strong>
              に担当者から比較見積をお送りいたします。
            </p>

            <div className="mt-2 grid w-full gap-3 sm:grid-cols-2">
              <InfoRow
                icon={Mail}
                title="確認メール"
                body="送信完了の控えを別途お送りしています。届いていない場合は迷惑メールフォルダをご確認ください。"
              />
              <InfoRow
                icon={Clock}
                title="返信目安"
                body="平日10〜18時の受付分は当日中、それ以外は翌営業日にご連絡します。"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button render={<Link href="/" />} variant="outline">
                TOPに戻る
              </Button>
              <Button
                render={<Link href="/column" />}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
              >
                関連コラムを読む
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function InfoRow({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4 text-left">
      <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
        <Icon className="size-3.5 text-brand" />
        {title}
      </p>
      <p className="mt-1.5 text-xs leading-body text-muted-foreground">{body}</p>
    </div>
  );
}
