import { ArrowLeft, Copy, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { EquityCurve } from "@/components/performance/equity-curve";
import { PerformanceTabs } from "@/components/performance/performance-tabs";
import { SymbolLogo } from "@/components/market/symbol-logo";
import { buttonVariants } from "@/components/ui/button";
import { computeCopyGrowth, demoCopyTrades } from "@/lib/copy-performance";
import { getCopyTrades } from "@/lib/data";
import { breadcrumbLd, JsonLd } from "@/lib/jsonld";
import { computePerformance, demoHistory } from "@/lib/performance";
import { pageMeta } from "@/lib/seo";
import { getSiteLinks } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

export const revalidate = 900;

export const metadata: Metadata = pageMeta({
  title: "سجل أداء خدمة النسخ — نمو الحساب بالنسبة المئوية",
  description: "نمو حساب خدمة نسخ التداول من QFX: النمو التراكمي، العائد الشهري، أقصى تراجع، ونسبة نجاح الصفقات — محسوب من الحساب الفعلي مباشرة.",
  path: "/performance/copy",
  keywords: "signals",
});

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
const dateAr = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ar", { year: "numeric", month: "long", day: "numeric" }) : "—");

function Kpi({ label, value, tone, hint }: { label: string; value: string; tone?: "up" | "down"; hint?: string }) {
  return (
    <div className="border-b border-border py-4" title={hint}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p dir="ltr" className={cn("num mt-1 whitespace-nowrap text-end text-[clamp(18px,5.5vw,24px)] font-bold md:text-[28px]", tone === "up" && "text-up", tone === "down" && "text-down")}>
        {value}
      </p>
    </div>
  );
}

export default async function CopyPerformancePage() {
  const links = await getSiteLinks();
  const { data, demo } = await getCopyTrades();
  const trades = demo ? demoCopyTrades(demoHistory()) : data;
  const g = computeCopyGrowth(trades);
  const p = computePerformance(trades);
  const maxMonth = Math.max(1, ...g.monthly.map((m) => Math.abs(m.growth)));

  return (
    <>
      <JsonLd data={breadcrumbLd([["الرئيسية", "/"], ["سجل الأداء", "/performance"], ["خدمة النسخ", "/performance/copy"]])} />
      <div className="container space-y-12 pb-8 pt-20 md:pb-12 md:pt-24">
        <PageTitle
          title="سجل أداء خدمة النسخ"
          text="نمو الحساب الرئيسي الذي تُنسخ منه الصفقات، محسوب تلقائياً من المنصة مباشرة — كل صفقة رابحة أو خاسرة، بعد العمولات والسواب."
        >
          <Link href="/signals" className={buttonVariants({ variant: "outline", size: "pill" })}>
            عن خدمة النسخ <ArrowLeft className="h-4 w-4" />
          </Link>
        </PageTitle>
        <PerformanceTabs active="copy" />

        {demo && (
          <p className="flex items-center gap-2 rounded-lg bg-gold/10 px-4 py-2.5 text-sm text-gold">
            <Info className="h-4 w-4 shrink-0" /> بيانات توضيحية — يظهر السجل الحقيقي تلقائياً بعد ربط حساب MT5.
          </p>
        )}

        {g.trades === 0 ? (
          <p className="py-16 text-center text-muted-foreground">لا توجد صفقات مغلقة بعد على حساب النسخ — يظهر السجل هنا مع أول صفقة مغلقة.</p>
        ) : (
          <>
            <section className="grid grid-cols-2 gap-x-8 md:grid-cols-4">
              <Kpi label="النمو التراكمي" value={pct(g.growth)} tone={g.growth >= 0 ? "up" : "down"} hint="عوائد الصفقات مركّبة — لا تتأثر بالإيداع والسحب" />
              <Kpi label="متوسط العائد الشهري" value={g.avgMonthly === null ? "—" : pct(g.avgMonthly)} tone={(g.avgMonthly ?? 0) >= 0 ? "up" : "down"} />
              <Kpi label="أقصى تراجع" value={`-${g.maxDrawdown}%`} tone="down" hint="أكبر هبوط من قمة الحساب" />
              <Kpi label="الأشهر الرابحة" value={`${g.profitableMonths} / ${g.monthly.length}`} />
              <Kpi label="عدد الصفقات" value={`${p.trades}`} hint={`${p.wins} رابحة / ${p.losses} خاسرة`} />
              <Kpi label="نسبة النجاح" value={p.winRate === null ? "—" : `${p.winRate}%`} />
              <Kpi label="معامل الربح" value={p.profitFactor === null ? "—" : `${p.profitFactor}`} hint="بالنقاط: مجموع الأرباح ÷ مجموع الخسائر" />
              <Kpi label="بداية السجل" value={dateAr(g.first)} />
            </section>

            <section>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-2xl font-bold">نمو الحساب %</h2>
                <p className="text-sm text-muted-foreground">
                  من {dateAr(g.first)} إلى {dateAr(g.last)}
                </p>
              </div>
              <div className="glass-card rounded-xl border border-border p-2">
                <EquityCurve points={g.curve} />
              </div>
            </section>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
              <section>
                <h2 className="mb-3 text-2xl font-bold">العائد الشهري</h2>
                <table className="w-full text-[14px]">
                  <thead className="border-b border-border text-xs text-muted-foreground">
                    <tr className="[&>th]:py-2.5 [&>th]:font-medium">
                      <th className="text-start">الشهر</th>
                      <th className="text-end">الصفقات</th>
                      <th className="w-[45%] text-end">العائد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.monthly.map((m) => (
                      <tr key={m.month} className="border-b border-border/60 [&>td]:py-3">
                        <td className="font-semibold">{monthName(m.month)}</td>
                        <td className="num text-end">{m.trades}</td>
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <span className="h-2 rounded-full" style={{ width: `${(Math.abs(m.growth) / maxMonth) * 60}%`, background: m.growth >= 0 ? "var(--chart-up)" : "var(--chart-down)" }} />
                            <span dir="ltr" className={cn("num w-20 text-end font-bold", m.growth >= 0 ? "text-up" : "text-down")}>{pct(m.growth)}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section>
                <h2 className="mb-3 text-2xl font-bold">حسب الرمز</h2>
                <table className="w-full text-[14px]">
                  <thead className="border-b border-border text-xs text-muted-foreground">
                    <tr className="[&>th]:py-2.5 [&>th]:font-medium">
                      <th className="text-start">الرمز</th>
                      <th className="text-end">الصفقات</th>
                      <th className="text-end">النجاح</th>
                      <th className="text-end">النقاط</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.bySymbol.map((s) => (
                      <tr key={s.symbol} className="border-b border-border/60 [&>td]:py-3">
                        <td>
                          <span className="flex items-center gap-2">
                            <SymbolLogo symbol={s.symbol} size={22} />
                            <span className="num font-semibold">{s.symbol}</span>
                          </span>
                        </td>
                        <td className="num text-end">{s.trades}</td>
                        <td className="num text-end">{s.winRate === null ? "—" : `${s.winRate}%`}</td>
                        <td dir="ltr" className={cn("num text-end font-bold", s.pips >= 0 ? "text-up" : "text-down")}>{`${s.pips > 0 ? "+" : ""}${s.pips}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          </>
        )}

        <section className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="rounded-xl border border-border p-6">
            <h2 className="mb-3 text-lg font-bold">كيف نحسب النمو؟</h2>
            <ul className="space-y-2 text-[15px] leading-7 text-muted-foreground">
              <li>• كل صفقة تُغلق على الحساب الرئيسي تُرسل تلقائياً من منصة MT5 بربحها الصافي (بعد العمولة والسواب).</li>
              <li>• عائد الصفقة = ربحها ÷ رصيد الحساب قبلها، ثم تُضرب العوائد ببعضها (نمو مركّب)، لذلك الإيداع والسحب لا يغيّران النتيجة.</li>
              <li>• نتيجتك عند النسخ تختلف حسب رصيدك ونسبة النسخ وفروقات التنفيذ عند الوسيط.</li>
              <li>• الأداء السابق لا يضمن النتائج المستقبلية. <Link href="/risk" className="text-primary underline">إفصاح المخاطر</Link></li>
            </ul>
          </div>
          <div className="glass-card flex flex-col justify-between gap-4 rounded-xl bg-panel p-6 text-panel-foreground">
            <div>
              <p className="flex items-center gap-2 text-lg font-bold"><Copy className="h-5 w-5" /> انسخ الصفقات تلقائياً</p>
              <p className="mt-1 text-sm text-panel-muted">افتح حسابك عبر الوكالة ثم اربطه بخدمة النسخ من منصة الوسيط.</p>
            </div>
            <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={cn(buttonVariants({ size: "pill" }), "w-fit")}>
              افتح حساباً للنسخ
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
