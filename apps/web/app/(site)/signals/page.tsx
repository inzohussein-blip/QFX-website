import type { Metadata } from "next";
import { getSiteLinks } from "@/lib/site-settings";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { PageTitle } from "@/components/page-title";
import { SignalsBoard } from "@/components/signals/signals-board";
import { StatsCards } from "@/components/signals/stats-cards";
import { buttonVariants } from "@/components/ui/button";
import { getSignalStats, getSignals } from "@/lib/data";
import { PaidSignals } from "@/components/signals/paid-signals";

export const metadata: Metadata = pageMeta({
  title: "التوصيات ونسخ التداول",
  description: "التوصيات الحية والسجل التاريخي الكامل مع نسبة النجاح ومجموع النقاط.",
  path: "/signals",
  keywords: "signals",
});

export const revalidate = 900;

export default async function SignalsPage() {
  const links = await getSiteLinks();
  const [{ data: stats }, { data: signals, demo }] = await Promise.all([getSignalStats(), getSignals(100)]);

  return (
    <div className="container space-y-10 py-8 md:py-12">
      <PageTitle
        title="التوصيات ونسخ التداول"
        text="كل توصية تُنشر هنا وفي قناة التيليجرام في نفس اللحظة، ويُحدَّث سجلها تلقائياً عند تحقق الهدف أو ضرب الوقف."
      >
        <Link href="/performance" className={buttonVariants({ variant: "outline", size: "pill" })}>
          سجل الأداء الكامل
        </Link>
      </PageTitle>
      <StatsCards stats={stats} />
      <PaidSignals />
      <SignalsBoard initial={signals} demo={demo} />

      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-secondary p-6 md:flex-row md:items-center md:p-8">
        <div>
          <h2 className="text-xl font-bold">تفضّل نسخ الصفقات تلقائياً؟</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            يمكن لعملاء الوكالة ربط حساباتهم بخدمة نسخ التداول عبر منصة الوسيط. الأداء السابق لا يضمن النتائج المستقبلية.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/performance/copy" className={buttonVariants({ variant: "outline", size: "pill" })}>
            سجل أداء النسخ
          </Link>
          <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={buttonVariants({ size: "pill" })}>
            افتح حساباً للنسخ
          </a>
        </div>
      </div>
    </div>
  );
}
