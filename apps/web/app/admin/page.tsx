import { POST_KIND_LABEL, type PostKind, type PostStatus, type ScenarioLogEntry } from "@qfx/shared";
import { AlertTriangle, BarChart3, CheckCircle2, Clock, Eye, Filter, Inbox, Newspaper, Send, UserPlus, Users, Workflow, XCircle, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { DashboardGrid } from "@/components/admin/dashboard-grid";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { layoutKey, normalizeLayout } from "@/lib/admin/dashboard-layout";
import { fmtDateTime } from "@/lib/admin/format";
import { getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings, loadState } from "@/lib/admin/settings";
import { configChecks, priceHealth } from "@/lib/site-health";
import { cn } from "@/lib/utils";

export const metadata = { title: "نظرة عامة" };

interface Row {
  id: string;
  kind: PostKind;
  status: PostStatus;
  title: string | null;
  body: string;
  created_at: string;
  published_at: string | null;
  scheduled_at: string | null;
  views?: number | null;
  source?: string | null;
}

const dayKey = (iso: string, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

export default async function OverviewPage() {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const tz = s.general.timezone;
  const since7 = new Date(Date.now() - 7 * 86400_000).toISOString();
  const [{ data: posts }, { data: audit }, { data: tasks }, leadsRes, savedLayout, scenarioLog] = await Promise.all([
    ctx.db.from("posts").select("id, kind, status, title, body, created_at, published_at, scheduled_at, views, source").gte("created_at", since7).order("created_at", { ascending: false }).limit(2000),
    ctx.db.from("audit_log").select("action, target, actor_email, created_at").order("created_at", { ascending: false }).limit(8),
    ctx.db.from("task_runs").select("task, ok, error, last_run_at").neq("task", "_tick_lock"),
    ctx.db.from("leads").select("id", { count: "exact", head: true }).gte("created_at", since7),
    ctx.db.from("settings").select("value").eq("key", layoutKey(ctx.user.id)).maybeSingle(),
    loadState<ScenarioLogEntry[]>(ctx, "scenario_log", []),
  ]);
  const layout = normalizeLayout(savedLayout.data?.value);
  const rows = (posts ?? []) as Row[];
  const today = dayKey(new Date().toISOString(), tz);
  const todayRows = rows.filter((r) => dayKey(r.created_at, tz) === today);
  const isPub = (r: Row) => r.status === "published" || r.status === "partial";

  const { data: upcoming } = await ctx.db
    .from("posts")
    .select("id, kind, status, title, body, scheduled_at, created_at, published_at")
    .eq("status", "scheduled")
    .order("scheduled_at")
    .limit(5);

  const kpis = [
    { label: "نُشر اليوم", value: todayRows.filter(isPub).length, icon: Send, tone: "text-success", href: "/admin/flow?status=published" },
    { label: "نُشر خلال 7 أيام", value: rows.filter(isPub).length, icon: CheckCircle2, tone: "text-foreground", href: "/admin/flow" },
    { label: "ينتظر موافقتك", value: rows.filter((r) => r.status === "pending").length, icon: Inbox, tone: "text-primary", href: "/admin/review" },
    { label: "مجدول", value: (upcoming ?? []).length, icon: Clock, tone: "text-sky-600 dark:text-sky-400", href: "/admin/calendar" },
    { label: "انفلتر/مكرر اليوم", value: todayRows.filter((r) => r.status === "filtered" || r.status === "duplicate").length, icon: Filter, tone: "text-muted-foreground", href: "/admin/flow?status=filtered" },
    { label: "فشل اليوم", value: todayRows.filter((r) => r.status === "failed" || r.status === "partial").length, icon: XCircle, tone: "text-destructive", href: "/admin/flow?status=failed" },
    { label: "طلبات انضمام (7 أيام)", value: leadsRes.count ?? 0, icon: UserPlus, tone: "text-gold", href: "/admin/crm" },
  ];

  // رسم آخر 7 أيام
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400_000);
    const key = dayKey(d.toISOString(), tz);
    return {
      key,
      label: new Intl.DateTimeFormat("ar-u-nu-latn", { weekday: "short", timeZone: tz }).format(d),
      published: rows.filter((r) => isPub(r) && dayKey(r.created_at, tz) === key).length,
      other: rows.filter((r) => !isPub(r) && dayKey(r.created_at, tz) === key).length,
    };
  });
  const srcMap = new Map<string, { all: number; pub: number }>();
  for (const r of todayRows) {
    const c = srcMap.get(r.source || "يدوي") ?? { all: 0, pub: 0 };
    c.all++;
    if (isPub(r)) c.pub++;
    srcMap.set(r.source || "يدوي", c);
  }
  const bySource = [...srcMap.entries()].sort((a, b) => b[1].all - a[1].all);
  const max = Math.max(1, ...days.map((d) => d.published + d.other));

  const byKind = new Map<PostKind, number>();
  rows.filter(isPub).forEach((r) => byKind.set(r.kind, (byKind.get(r.kind) ?? 0) + 1));
  const failing = (tasks ?? []).filter((t) => t.ok === false);
  const missingConfig = (await configChecks()).filter((c) => c.required && c.ok === false);
  const prices = await priceHealth();
  const viewed = rows.filter((r) => r.views).sort((a, b) => Number(b.views) - Number(a.views));
  const avgByKind = [...new Set(viewed.map((r) => r.kind))]
    .map((k) => {
      const list = viewed.filter((r) => r.kind === k);
      return { k, avg: Math.round(list.reduce((a, r) => a + Number(r.views), 0) / list.length) };
    })
    .sort((a, b) => b.avg - a.avg);

  return (
    <>
      <PageHeader title="نظرة عامة" description="ملخص ما نشره البوت وما ينتظرك، وآخر ما حدث في اللوحة." />

      {(failing.length > 0 || s.general.paused || !s.destinations.length || missingConfig.length > 0 || !prices.ok) && (
        <div className="mb-6 space-y-2">
          {!prices.ok && (
            <Warn href="/admin/system#prices" bad>
              مصدر الأسعار متعطل: {prices.total - prices.live} من {prices.total} أسواق تعرض بيانات توضيحية.
            </Warn>
          )}
          {missingConfig.length > 0 && (
            <Warn href="/admin/system#site">
              إعدادات ناقصة قبل الإطلاق: {missingConfig.map((c) => c.label).join("، ")}.
            </Warn>
          )}
          {s.general.paused && <Warn href="/admin/settings#general">النشر التلقائي متوقف مؤقتاً — المحتوى الجديد ينتظر موافقتك.</Warn>}
          {!s.destinations.length && <Warn href="/admin/settings#destinations">لم تُضف قنوات نشر بعد — أضفها من الإعدادات ← قنوات النشر.</Warn>}
          {failing.map((t) => (
            <Warn key={t.task} href="/admin/system" bad>
              المهمة «{t.task}» متوقفة: {t.error}
            </Warn>
          ))}
        </div>
      )}

      <DashboardGrid
        initial={layout}
        widgets={{
          kpis: (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
              {kpis.map((k) => (
                <Link key={k.label} href={k.href} className="rounded-2xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10">
                      <k.icon className={cn("h-4 w-4", k.tone)} />
                    </span>
                    {k.label}
                  </div>
                  <p className={cn("num mt-3 text-2xl font-bold", k.tone)}>{k.value}</p>
                </Link>
              ))}
            </div>
          ),
          chart: (
            <div className="h-full rounded-2xl border border-border bg-card p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">آخر 7 أيام</h2>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-primary" /> نُشر</span>
                  <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-zinc-300 dark:bg-zinc-600" /> لم يُنشر</span>
                </div>
              </div>
              <div className="flex h-44 items-end gap-3" dir="ltr">
                {days.map((d) => (
                  <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="num text-[11px] text-muted-foreground">{d.published}</span>
                    <div className="flex w-full max-w-10 flex-col-reverse overflow-hidden rounded-t" style={{ height: `${((d.published + d.other) / max) * 130 + 2}px` }}>
                      <div className="bg-primary" style={{ flexGrow: d.published }} />
                      <div className="bg-zinc-300 dark:bg-zinc-600" style={{ flexGrow: d.other }} />
                    </div>
                    <span className="text-[11px] text-muted-foreground">{d.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                {[...byKind.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                  <span key={k} className="rounded-full bg-secondary px-3 py-1 text-xs">
                    {POST_KIND_LABEL[k]} <b className="num ms-1">{n}</b>
                  </span>
                ))}
              </div>
            </div>
          ),
          upcoming: (
            <Card icon={Clock} title="المواعيد القادمة" href="/admin/calendar" link="التقويم">
              <ul>
                {(upcoming ?? []).map((p) => (
                  <li key={p.id} className="flex items-start gap-3 border-b border-border/60 px-5 py-3 text-sm last:border-0">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <div className="min-w-0">
                      <p className="truncate">{p.title || p.body.replace(/[*_`]/g, "").slice(0, 70)}</p>
                      <p className="num text-xs text-muted-foreground">{fmtDateTime(p.scheduled_at, tz)}</p>
                    </div>
                  </li>
                ))}
                {!upcoming?.length && <Empty>لا منشورات مجدولة</Empty>}
              </ul>
            </Card>
          ),
          top_views: (
            <Card icon={Eye} title="الأكثر مشاهدة (7 أيام)">
              <ul>
                {viewed.slice(0, 6).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-border/60 px-5 py-2.5 text-sm last:border-0">
                    <span className="num w-14 shrink-0 font-bold text-primary">{p.views}</span>
                    <span className="min-w-0 flex-1 truncate">{p.title || p.body.replace(/[*_`<>]/g, "").slice(0, 80)}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{POST_KIND_LABEL[p.kind]}</span>
                  </li>
                ))}
                {!viewed.length && <Empty>لا مشاهدات مسجلة بعد</Empty>}
              </ul>
            </Card>
          ),
          avg_views: (
            <Card icon={BarChart3} title="متوسط المشاهدات لكل نوع">
              <ul className="space-y-2 p-5">
                {avgByKind.map(({ k, avg: n }) => (
                  <li key={k} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0">{POST_KIND_LABEL[k]}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded bg-secondary">
                      <span className="block h-full bg-primary" style={{ width: `${(n / Math.max(...avgByKind.map((x) => x.avg))) * 100}%` }} />
                    </span>
                    <span className="num w-12 text-end">{n}</span>
                  </li>
                ))}
                {!avgByKind.length && <li className="py-1 text-center text-sm text-muted-foreground">لا مشاهدات مسجلة بعد</li>}
              </ul>
            </Card>
          ),
          recent: (
            <Card icon={Workflow} title="آخر ما حدث بالبوت" href="/admin/flow" link="السجل الكامل">
              <ul>
                {rows.slice(0, 8).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-border/60 px-5 py-2.5 text-sm last:border-0">
                    <StatusBadge status={p.status} />
                    <span className="min-w-0 flex-1 truncate">{p.title || p.body.slice(0, 80)}</span>
                    <span className="num shrink-0 text-xs text-muted-foreground">{fmtDateTime(p.created_at, tz)}</span>
                  </li>
                ))}
                {!rows.length && <Empty>لا شيء بعد</Empty>}
              </ul>
            </Card>
          ),
          activity: (
            <Card icon={Users} title="آخر نشاط الفريق" href="/admin/activity" link="سجل النشاط">
              <ul>
                {(audit ?? []).map((a, i) => (
                  <li key={i} className="flex items-center gap-3 border-b border-border/60 px-5 py-2.5 text-sm last:border-0">
                    <span className="font-semibold">{a.actor_email}</span>
                    <span className="num rounded bg-secondary px-1.5 text-[11px] text-muted-foreground">{a.action}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{a.target}</span>
                    <span className="num shrink-0 text-xs text-muted-foreground">{fmtDateTime(a.created_at, tz)}</span>
                  </li>
                ))}
                {!audit?.length && <Empty>لا نشاط بعد</Empty>}
              </ul>
            </Card>
          ),
          sources: (
            <Card icon={Newspaper} title="المصادر اليوم" href="/admin/flow-map" link="خريطة المسار">
              <ul>
                {bySource.slice(0, 8).map(([src, c]) => (
                  <li key={src} className="flex items-center gap-3 border-b border-border/60 px-5 py-2.5 text-sm last:border-0">
                    <span className="min-w-0 flex-1 truncate">{src}</span>
                    <span className="num text-xs text-success">{c.pub} نُشر</span>
                    <span className="num w-16 text-end text-xs text-muted-foreground">من {c.all}</span>
                  </li>
                ))}
                {!bySource.length && <Empty>لا محتوى اليوم بعد</Empty>}
              </ul>
            </Card>
          ),
          scenarios: (
            <Card icon={Zap} title="آخر تشغيلات السيناريوهات" href="/admin/scenarios" link="السيناريوهات">
              <ul>
                {scenarioLog.slice(0, 8).map((e, i) => (
                  <li key={i} className="flex items-center gap-3 border-b border-border/60 px-5 py-2.5 text-sm last:border-0">
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", e.error ? "bg-destructive" : "bg-success")} />
                    <span className="shrink-0 font-semibold">{e.name}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.error || e.title}</span>
                    <span className="num shrink-0 text-xs text-muted-foreground">{fmtDateTime(e.at, tz)}</span>
                  </li>
                ))}
                {!scenarioLog.length && <Empty>لم يعمل أي سيناريو بعد</Empty>}
              </ul>
            </Card>
          ),
        }}
      />
    </>
  );
}

function Card({ title, href, link, icon: Icon, children }: { title: string; href?: string; link?: string; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="h-full rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="flex items-center gap-2.5 font-bold">
          {Icon && (
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-4 w-4" />
            </span>
          )}
          {title}
        </h2>
        {href && <Link href={href} className="text-xs text-primary hover:underline">{link}</Link>}
      </div>
      {children}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <li className="px-5 py-6 text-center text-sm text-muted-foreground">{children}</li>;

function Warn({ children, href, bad }: { children: React.ReactNode; href: string; bad?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 rounded-lg border px-4 py-3 text-sm", bad ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-gold/40 bg-gold/10 text-gold")}>
      <AlertTriangle className="h-4 w-4 shrink-0" />
      {children}
    </Link>
  );
}
