import Link from "next/link";
import { PageHeader, Section } from "@/components/admin/ui";
import { getAdminContext } from "@/lib/admin/session";
import { cn } from "@/lib/utils";

export const metadata = { title: "مسار التحويل" };

const DAY = 86_400_000;
const PERIODS = { "7": "7 أيام", "30": "30 يوماً", "90": "90 يوماً" } as const;
type Period = keyof typeof PERIODS;

interface LeadRow {
  status: string;
  plan: string;
  paid_until: string | null;
  referral_source: string | null;
  broker_account_id: string | null;
}

const CONTACTED = ["contacted", "registered", "verified", "funded"];
const OPENED = ["registered", "verified", "funded"];
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

/** مسار العميل من النقرة حتى الاشتراك المميز، مع مقارنة مصادر الإحالة */
export default async function FunnelPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const ctx = (await getAdminContext())!;
  const { p = "30" } = await searchParams;
  const period: Period = p in PERIODS ? (p as Period) : "30";
  const since = new Date(Date.now() - Number(period) * DAY).toISOString();

  const [{ count: clicks }, { data }] = await Promise.all([
    ctx.db.from("link_clicks").select("id", { count: "exact", head: true }).gte("created_at", since),
    ctx.db.from("leads").select("status, plan, paid_until, referral_source, broker_account_id").gte("created_at", since).limit(50000),
  ]);
  const leads = (data ?? []) as LeadRow[];
  const isOpened = (l: LeadRow) => OPENED.includes(l.status) || Boolean(l.broker_account_id);
  const isPaid = (l: LeadRow) => l.plan === "paid";

  const stages = [
    { label: "نقرات الروابط المتتبَّعة", n: clicks ?? 0, hint: "/go و /r" },
    { label: "سجّلوا ورقمهم QFX", n: leads.length },
    { label: "تواصل معهم الفريق", n: leads.filter((l) => CONTACTED.includes(l.status)).length },
    { label: "فتحوا حساباً عند الوسيط", n: leads.filter(isOpened).length },
    { label: "أودعوا", n: leads.filter((l) => l.status === "funded").length },
    { label: "الخطة المميزة", n: leads.filter(isPaid).length },
  ];
  const top = Math.max(1, ...stages.map((s) => s.n));

  const bySource = new Map<string, { leads: number; opened: number; funded: number; paid: number }>();
  for (const l of leads) {
    const k = l.referral_source || "مباشر";
    const r = bySource.get(k) ?? { leads: 0, opened: 0, funded: 0, paid: 0 };
    r.leads++;
    if (isOpened(l)) r.opened++;
    if (l.status === "funded") r.funded++;
    if (isPaid(l)) r.paid++;
    bySource.set(k, r);
  }
  const sources = [...bySource.entries()].sort((a, b) => b[1].leads - a[1].leads);

  return (
    <>
      <PageHeader
        title="مسار التحويل"
        description="من أول نقرة حتى الإيداع والاشتراك المميز، للعملاء الذين سجّلوا خلال الفترة. حالة العميل تُحدَّث من «العملاء والأعضاء»."
        actions={
          <div className="flex gap-1 rounded-lg border border-border p-1">
            {(Object.keys(PERIODS) as Period[]).map((k) => (
              <Link key={k} href={`/admin/funnel?p=${k}`} className={cn("rounded-md px-3 py-1.5 text-sm", k === period ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>
                {PERIODS[k]}
              </Link>
            ))}
          </div>
        }
      />
      <div className="space-y-6">
        <Section title="📉 المراحل" description="النسبة بجانب كل مرحلة = من المرحلة التي قبلها.">
          <ol className="space-y-3">
            {stages.map((s, i) => (
              <li key={s.label}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {s.label} {s.hint && <span className="text-xs text-muted-foreground" dir="ltr">({s.hint})</span>}
                  </span>
                  <span className="tabular-nums">
                    <b>{s.n.toLocaleString("en")}</b>
                    {i > 0 && <span className="ms-2 text-xs text-muted-foreground">{pct(s.n, stages[i - 1]!.n)}</span>}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(s.n ? 2 : 0, (s.n / top) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-muted-foreground">
            النقرات تشمل كل الزوار (حتى من لم يسجّل)، والمراحل التالية تخص من سجّل خلال الفترة. «فتحوا حساباً» = الحالة «سجّل/تحقق/أودع» أو أرسل رقم حساب الوسيط.
          </p>
        </Section>

        <Section title="🧭 حسب مصدر الإحالة" description="أي قناة تسويقية تجلب عملاء يودعون فعلاً — المصدر يُحفظ من روابط /go و /r أو ?ref=.">
          {sources.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border text-start">
                    <th className="py-2 text-start font-medium">المصدر</th>
                    <th className="py-2 font-medium">سجّلوا</th>
                    <th className="py-2 font-medium">فتحوا حساباً</th>
                    <th className="py-2 font-medium">أودعوا</th>
                    <th className="py-2 font-medium">مميز</th>
                    <th className="py-2 font-medium">تحويل للإيداع</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map(([k, r]) => (
                    <tr key={k} className="border-b border-border/60 text-center tabular-nums">
                      <td className="py-2 text-start font-medium" dir="auto">{k}</td>
                      <td>{r.leads}</td>
                      <td>{r.opened}</td>
                      <td>{r.funded}</td>
                      <td>{r.paid}</td>
                      <td className={cn(r.funded && "font-semibold text-success")}>{pct(r.funded, r.leads)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">لا يوجد تسجيلات خلال هذه الفترة.</p>
          )}
        </Section>
      </div>
    </>
  );
}
