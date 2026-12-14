import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { RunTickButton } from "@/components/admin/run-tick-button";
import { PageHeader, Section } from "@/components/admin/ui";
import { botConfigured, callBot } from "@/lib/admin/bot-api";
import { fmtDateTime } from "@/lib/admin/format";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";
import { memoryPressure, readUsage, type Usage } from "@qfx/shared/sysmon";
import { configChecks, priceHealth } from "@/lib/site-health";

export const metadata = { title: "صحة النظام" };

const TASK_LABEL: Record<string, string> = {
  publish_due: "نشر المجدول",
  news: "جلب الأخبار",
  calendar_sync: "مزامنة المفكرة",
  event_alerts: "تنبيهات قبل الأخبار",
  price_alerts: "تنبيهات الأسعار",
  greetings: "التحيات",
  agenda: "أجندة اليوم",
  weekly: "ملخص الأسبوع",
  sysmon: "مراقبة الذاكرة",
  db_backup: "النسخ الاحتياطي اليومي",
  uptime_web: "مراقبة الموقع",
  webhook_guard: "فحص Webhook تيليجرام",
};

interface Status {
  bot?: { username?: string; first_name?: string; error?: string };
  webhook?: { url: string; pending: number; last_error: string | null; last_error_date: number | null } | null;
  paused?: boolean;
  env?: { prices: boolean; admins: number; tradingview: boolean };
  memory?: { rss_mb: number; uptime_s: number };
  usage?: Usage;
}

function UsageCard({ title, u }: { title: string; u: Usage | null | undefined }) {
  if (!u) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">لا توجد قراءة (الخدمة لا ترد أو إصدار قديم)</p>
      </div>
    );
  }
  const p = memoryPressure(u);
  const pct = p === null ? null : Math.min(100, Math.round(p * 100));
  const tone = pct === null ? "bg-primary" : pct > 85 ? "bg-destructive" : pct > 65 ? "bg-gold" : "bg-success";
  const hours = Math.floor(u.uptime_s / 3600);
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">{title}</p>
        <p className="num text-[11px] text-muted-foreground" dir="ltr">{u.node}</p>
      </div>
      <div className="mt-3 flex items-baseline justify-between text-xs">
        <span>الذاكرة</span>
        <span className="num" dir="ltr">
          {u.container_mb ?? u.rss_mb}MB{u.limit_mb ? ` / ${u.limit_mb >= 1024 ? `${(u.limit_mb / 1024).toFixed(1)}GB` : `${u.limit_mb}MB`}` : ""}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct ?? 0}%` }} />
      </div>
      <p className="num mt-2 text-[11px] text-muted-foreground">
        {pct === null ? "لا يوجد حد معروف للحاوية" : `${pct}% من الحد`} • المعالج {u.cpu_pct}% • يعمل منذ {hours ? `${hours} ساعة` : `${Math.round(u.uptime_s / 60)} دقيقة`}
      </p>
    </div>
  );
}

export default async function SystemPage() {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const tz = s.general.timezone;
  const [{ data: tasks }, status] = await Promise.all([
    ctx.db.from("task_runs").select("*").neq("task", "_tick_lock").order("task"),
    ctx.demo || !botConfigured() ? Promise.resolve(null) : callBot<Status>("/status", "GET", undefined, 45_000),
  ]);
  const st = status?.ok ? status.data : null;
  const site = (await configChecks());
  const prices = await priceHealth();
  const lastTick = (tasks ?? []).map((t) => t.last_run_at).filter(Boolean).sort().at(-1) as string | undefined;
  const tickAge = lastTick ? Math.round((Date.now() - new Date(lastTick).getTime()) / 60000) : null;

  const checks = [
    { label: "خدمة البوت", ok: ctx.demo ? null : Boolean(st), detail: ctx.demo ? "وضع المعاينة" : st ? `@${st.bot?.username ?? "?"}` : status?.error ?? "BOT_API_URL غير مضبوط" },
    { label: "Webhook تيليجرام", ok: st ? Boolean(st.webhook?.url) && !st.webhook?.last_error : null, detail: st?.webhook ? (st.webhook.last_error ? `آخر خطأ: ${st.webhook.last_error}` : `${st.webhook.pending} تحديث معلّق`) : "—" },
    { label: "دورة المهام", ok: tickAge === null ? null : tickAge <= 15, detail: tickAge === null ? "لم تعمل بعد — اضبط cron كل 5 دقائق" : `آخر تشغيل قبل ${tickAge} دقيقة` },
    { label: "مدراء البوت (أزرار الموافقة)", ok: st ? (st.env?.admins ?? 0) > 0 : null, detail: st ? `${st.env?.admins ?? 0} حساب في TELEGRAM_ADMIN_IDS` : "—" },
    { label: "أسعار البوت", ok: st ? true : null, detail: st ? (st.env?.prices ? "مصادر مجانية + Twelve Data احتياطي" : "مصادر مجانية (Yahoo / Binance / gold-api)") : "—" },
    { label: "النشر التلقائي", ok: !s.general.paused, detail: s.general.paused ? "متوقف مؤقتاً" : "يعمل" },
  ];

  return (
    <>
      <PageHeader title="صحة النظام" description="حالة خدمة البوت والـ Webhook وكل مهمة آلية: متى اشتغلت آخر مرة، وهل نجحت، وآخر خطأ. بعد 3 إخفاقات متتالية يصلك تنبيه على تيليجرام." actions={canEdit(ctx.role) && <RunTickButton />} />
      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {checks.map((c) => (
          <div key={c.label} className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            {c.ok === null ? <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" /> : c.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <XCircle className="h-5 w-5 shrink-0 text-destructive" />}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{c.label}</p>
              <p className="mt-0.5 wrap-break-word text-xs text-muted-foreground">{c.detail}</p>
            </div>
          </div>
        ))}
      </div>
      <h2 id="site" className="mb-3 scroll-mt-20 text-base font-bold">إعدادات الموقع</h2>
      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {site.map((c) => (
          <div key={c.id} className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            {c.ok === null ? <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" /> : c.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <XCircle className="h-5 w-5 shrink-0 text-destructive" />}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{c.label}</p>
              <p className="mt-0.5 wrap-break-word text-xs text-muted-foreground" dir="auto">{c.detail}</p>
              {c.ok !== true && c.fix && <p className="mt-1 wrap-break-word text-xs text-foreground/80">{c.fix}</p>}
            </div>
          </div>
        ))}
      </div>
      <h2 id="prices" className="mb-1 scroll-mt-20 text-base font-bold">مصادر الأسعار ({prices.live}/{prices.total} حقيقية)</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Yahoo Finance للعملات والنفط والمعادن، Binance للكريبتو، gold-api.com للسعر الفوري للذهب والفضة. السوق الأحمر يعرض بيانات توضيحية لتعذّر مصادره؛ المراقبة الآلية: <span dir="ltr">/api/health/prices</span>.
      </p>
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {prices.markets.map((m) => (
          <div key={m.symbol} className={cn("rounded-lg border p-3", m.live ? "border-border bg-card" : "border-destructive/40 bg-destructive/10")}>
            <p className="num text-sm font-bold">{m.symbol}</p>
            <p className="num text-xs text-muted-foreground">{m.live ? `آخر شمعة قبل ${m.lastCandleAgeMin} د` : "توضيحي"}</p>
          </div>
        ))}
      </div>
      <h2 id="resources" className="mb-1 scroll-mt-20 text-base font-bold">موارد الخوادم</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        قراءة لحظية من كل خدمة. إذا تجاوزت ذاكرة البوت 85% من الحد يصلك تنبيه على تيليجرام. المعالج: متوسط منذ آخر قراءة (من نواة واحدة).
      </p>
      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        <UsageCard title="الموقع ولوحة التحكم" u={readUsage()} />
        <UsageCard title="البوت" u={st?.usage} />
      </div>
      <Section title="المهام الآلية">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
                <th>المهمة</th><th>الحالة</th><th>آخر تشغيل</th><th>مرات التشغيل</th><th>آخر نتيجة / خطأ</th>
              </tr>
            </thead>
            <tbody>
              {(tasks ?? []).map((t) => (
                <tr key={t.task} className="border-t border-border/60 align-top [&>td]:px-3 [&>td]:py-2.5">
                  <td className="font-semibold">{TASK_LABEL[t.task] ?? t.task}<span className="num block text-[11px] font-normal text-muted-foreground">{t.task}</span></td>
                  <td>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", t.ok ? "bg-success/15 text-success" : t.ok === false ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground")}>
                      {t.ok ? "يعمل" : t.ok === false ? `فشل ×${t.failures}` : "—"}
                    </span>
                  </td>
                  <td className="num text-xs">{fmtDateTime(t.last_run_at, tz)}</td>
                  <td className="num text-xs text-muted-foreground">{t.runs}</td>
                  <td className="max-w-md">
                    <code className={cn("num block max-h-20 overflow-auto whitespace-pre-wrap break-all text-[11px]", t.ok === false ? "text-destructive" : "text-muted-foreground")} dir="ltr">
                      {t.error ?? (t.result ? JSON.stringify(t.result) : "—")}
                    </code>
                  </td>
                </tr>
              ))}
              {!tasks?.length && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">لم تعمل أي مهمة بعد</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
