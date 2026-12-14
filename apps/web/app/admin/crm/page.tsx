import { Download, Search } from "lucide-react";
import Link from "next/link";
import { LEAD_STATUS, LeadsTable, type LeadRow } from "@/components/admin/leads-table";
import { PageHeader, Section } from "@/components/admin/ui";
import { buttonVariants } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/admin/format";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";

export const metadata = { title: "العملاء" };

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ status?: string; plan?: string; q?: string; f?: string }> }) {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const tz = s.general.timezone;
  const { status = "", plan = "", q = "", f = "" } = await searchParams;
  const soonIso = new Date(Date.now() + 7 * 86400_000).toISOString();
  let lq = ctx.db.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
  if (status) lq = lq.eq("status", status);
  if (plan === "paid" || plan === "free") lq = lq.eq("plan", plan);
  if (f === "expiring") lq = lq.eq("plan", "paid").gt("paid_until", new Date().toISOString()).lte("paid_until", soonIso);
  const term = q.trim().replace(/[,()*%]/g, " ").slice(0, 60);
  if (term) lq = lq.or(["public_id", "full_name", "phone", "email", "telegram_username", "broker_account_id"].map((c) => `${c}.ilike.*${term}*`).join(","));
  const [{ data: leads }, { data: all }] = await Promise.all([lq, ctx.db.from("leads").select("status, plan, paid_until, referral_source").limit(20000)]);
  const ids = (leads ?? []).map((l) => l.id as string);
  const { data: devs } = ids.length ? await ctx.db.from("client_devices").select("client_id").in("client_id", ids) : { data: [] };
  const devCount = new Map<string, number>();
  for (const d of devs ?? []) devCount.set(d.client_id, (devCount.get(d.client_id) ?? 0) + 1);

  const now = Date.now();
  const paidActive = (all ?? []).filter((l) => l.plan === "paid" && (!l.paid_until || new Date(l.paid_until).getTime() > now)).length;
  const expiring = (all ?? []).filter((l) => l.plan === "paid" && l.paid_until && new Date(l.paid_until).getTime() > now && new Date(l.paid_until).getTime() <= now + 7 * 86400_000).length;
  const funnel = Object.keys(LEAD_STATUS).map((k) => ({ k, n: (all ?? []).filter((l) => l.status === k).length }));
  const refCount = new Map<string, number>();
  for (const l of all ?? []) if (l.referral_source && l.referral_source !== "website") refCount.set(l.referral_source, (refCount.get(l.referral_source) ?? 0) + 1);
  const topRef = [...refCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const rows: LeadRow[] = (leads ?? []).map((l) => ({
    ...(l as LeadRow),
    createdLabel: fmtDateTime(l.created_at, tz),
    paidLabel: l.paid_until ? new Intl.DateTimeFormat("ar-u-nu-latn", { dateStyle: "medium", timeZone: tz }).format(new Date(l.paid_until)) : null,
    devices: devCount.get(l.id) ?? 0,
    paidActive: l.plan === "paid" && (!l.paid_until || new Date(l.paid_until).getTime() > now),
    paidSoon: l.plan === "paid" && !!l.paid_until && new Date(l.paid_until).getTime() > now && new Date(l.paid_until).getTime() - now < 7 * 86400_000,
  }));
  const qs = (p: Record<string, string>) => {
    const u = new URLSearchParams({ ...(status && { status }), ...(plan && { plan }), ...(f && { f }), ...(q && { q }), ...p });
    for (const [k, v] of [...u.entries()]) if (!v) u.delete(k);
    return `/admin/crm${u.size ? `?${u}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="العملاء"
        description="كل عميل يسجّل برقم هاتفه وبريده ويحصل على رقم ثابت QFX-xxxxx. فعّل الخطة المميزة يدوياً بعد الدفع، وأرسل رابط دخول لمن فقد جهازه."
        actions={
          ctx.role === "admin" ? (
            <Link href="/admin/crm/export" className={buttonVariants({ variant: "outline" })}>
              <Download className="h-4 w-4" /> تصدير CSV
            </Link>
          ) : undefined
        }
      />
      <form className="mb-4 flex max-w-xl items-center gap-2" action="/admin/crm">
        {status && <input type="hidden" name="status" value={status} />}
        {plan && <input type="hidden" name="plan" value={plan} />}
        {f && <input type="hidden" name="f" value={f} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" defaultValue={q} placeholder="ابحث بالرقم QFX- أو الاسم أو الهاتف أو البريد" className="h-10 w-full rounded-md border border-input bg-background ps-9 text-sm" />
        </div>
        <button className={buttonVariants({ variant: "outline" })}>بحث</button>
      </form>
      <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-9">
        <Link href={qs({ plan: plan === "paid" ? "" : "paid" })} className={cn("rounded-lg border bg-card p-3 text-center", plan === "paid" ? "border-gold" : "border-border")}>
          <p className="num text-2xl font-bold text-gold">{paidActive}</p>
          <p className="mt-1 text-xs text-muted-foreground">⭐ مميز فعّال</p>
        </Link>
        <Link href={qs({ f: f === "expiring" ? "" : "expiring" })} className={cn("rounded-lg border bg-card p-3 text-center", f === "expiring" ? "border-destructive" : "border-border")}>
          <p className={cn("num text-2xl font-bold", expiring && "text-destructive")}>{expiring}</p>
          <p className="mt-1 text-xs text-muted-foreground">⏳ تنتهي خلال 7 أيام</p>
        </Link>
        <Link href={qs({ plan: "", status: "", f: "" })} className="rounded-lg border border-border bg-card p-3 text-center">
          <p className="num text-2xl font-bold">{all?.length ?? 0}</p>
          <p className="mt-1 text-xs text-muted-foreground">كل العملاء</p>
        </Link>
        {funnel.map(({ k, n }) => (
          <Link key={k} href={qs({ status: status === k ? "" : k })} className={cn("rounded-lg border bg-card p-3 text-center", status === k ? "border-primary" : "border-border hover:border-zinc-400 dark:hover:border-zinc-600")}>
            <p className="num text-2xl font-bold">{n}</p>
            <p className="mt-1 text-xs text-muted-foreground">{LEAD_STATUS[k].label}</p>
          </Link>
        ))}
      </div>
      <div className="mb-6">
        <Section title={`العملاء${status ? ` — ${LEAD_STATUS[status]?.label}` : ""}${plan === "paid" ? " — الخطة المميزة" : ""}${f === "expiring" ? " — تنتهي خلال 7 أيام" : ""} (${rows.length})`}>
          <LeadsTable leads={rows} canEdit={canEdit(ctx.role)} />
        </Section>
      </div>
      <Section title="🏆 مصادر الإحالة">
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {topRef.map(([code, n], i) => (
            <li key={code} className="flex items-center gap-3 text-sm">
              <span className="num w-5 text-muted-foreground">{i + 1}</span>
              <span className="num flex-1">{code}</span>
              <span className="num font-bold text-primary">{n}</span>
            </li>
          ))}
          {!topRef.length && <li className="text-sm text-muted-foreground">لا إحالات بعد</li>}
        </ol>
      </Section>
    </>
  );
}
