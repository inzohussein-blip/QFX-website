import { POLICY_MODE_LABEL, POST_KIND_LABEL, type BotSettings, type PolicyKind, type PostKind, type PostStatus } from "@qfx/shared";
import { BarChart3, CheckCircle2, Clock, Eye, Inbox, Settings2, XCircle } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";

export const metadata = { title: "أداء الأقسام" };

interface SectionDef {
  key: string;
  label: string;
  kinds: PostKind[];
  policy?: PolicyKind;
  settings: { href: string; label: string }[];
  enabled: (s: BotSettings) => boolean;
}

const SECTIONS: SectionDef[] = [
  { key: "news", label: "📰 الأخبار", kinds: ["news"], policy: "news", settings: [{ href: "/admin/settings#news", label: "الأخبار والمصادر" }, { href: "/admin/settings#news_style", label: "شكل الخبر" }, { href: "/admin/rules", label: "القواعد" }], enabled: (s) => s.news.enabled },
  { key: "agenda", label: "📅 الأجندة", kinds: ["agenda", "event_alert", "event_result", "outlook"], policy: "agenda", settings: [{ href: "/admin/settings#calendar", label: "الأجندة" }, { href: "/admin/settings#extras", label: "النظرة والنتائج" }], enabled: (s) => s.calendar.agenda_enabled || s.calendar.pre_alert_enabled },
  { key: "greetings", label: "☀️ التحيات والملخصات", kinds: ["greeting", "weekly"], settings: [{ href: "/admin/settings#greetings", label: "التحيات" }, { href: "/admin/settings#weekly", label: "ملخص الأسبوع" }], enabled: (s) => s.greetings.morning.enabled || s.greetings.open.enabled || s.weekly.enabled },
  { key: "analysis", label: "📈 التوصيات والتحليل", kinds: ["signal", "tradingview", "mt5"], policy: "tradingview", settings: [{ href: "/admin/signals", label: "التوصيات" }, { href: "/admin/settings#tradingview", label: "TradingView" }, { href: "/admin/mt5", label: "MT5" }], enabled: () => true },
  { key: "alerts", label: "🔔 تنبيهات الأسعار", kinds: ["price_alert"], policy: "price_alert", settings: [{ href: "/admin/alerts", label: "تنبيهات الأسعار" }], enabled: () => true },
  { key: "manual", label: "✍️ منشوراتك", kinds: ["manual"], settings: [{ href: "/admin/compose", label: "منشور جديد" }, { href: "/admin/settings#general", label: "التوقيع والتحذير" }], enabled: () => true },
];

const RANGES = { "7d": { label: "7 أيام", days: 7 }, "30d": { label: "30 يوماً", days: 30 } } as const;
type Range = keyof typeof RANGES;

interface Row {
  kind: PostKind;
  status: PostStatus;
  title: string | null;
  body: string;
  views: number | null;
  created_at: string;
  published_at: string | null;
}

const isPub = (r: Row) => r.status === "published" || r.status === "partial";
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** أداء كل قسم: كم دخل، كم نُشر وكم توقف، المشاهدات، أفضل ساعة، وروابط إعداداته */
export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ s?: string; range?: string }> }) {
  const ctx = (await getAdminContext())!;
  const st = await loadAdminSettings(ctx);
  const tz = st.general.timezone;
  const q = await searchParams;
  const range: Range = q.range && q.range in RANGES ? (q.range as Range) : "7d";
  const days = RANGES[range].days;
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const { data } = await ctx.db.from("posts").select("kind, status, title, body, views, created_at, published_at").gte("created_at", since).limit(8000);
  const rows = (data ?? []) as Row[];

  const stats = SECTIONS.map((sec) => {
    const list = rows.filter((r) => sec.kinds.includes(r.kind));
    const pub = list.filter(isPub);
    const viewed = pub.filter((r) => r.views);
    return {
      sec,
      list,
      total: list.length,
      pub: pub.length,
      pending: list.filter((r) => r.status === "pending").length,
      stopped: list.filter((r) => ["filtered", "duplicate", "rejected"].includes(r.status)).length,
      failed: list.filter((r) => r.status === "failed").length,
      avgViews: viewed.length ? Math.round(viewed.reduce((a, r) => a + Number(r.views), 0) / viewed.length) : null,
    };
  });
  const cur = stats.find((x) => x.sec.key === q.s) ?? stats[0];
  const hourOf = (iso: string) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(iso)));
  const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

  // تفاصيل القسم المختار
  const pubRows = cur.list.filter(isPub);
  const byHour = Array.from({ length: 24 }, (_, h) => pubRows.filter((r) => hourOf(r.published_at ?? r.created_at) === h));
  const hourViews = byHour.map((l) => (l.filter((r) => r.views).length ? Math.round(l.reduce((a, r) => a + Number(r.views ?? 0), 0) / l.filter((r) => r.views).length) : 0));
  const bestHour = hourViews.some(Boolean) ? hourViews.indexOf(Math.max(...hourViews)) : byHour.map((l) => l.length).indexOf(Math.max(...byHour.map((l) => l.length)));
  const maxHour = Math.max(1, ...byHour.map((l) => l.length));
  const daily = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() - (days - 1 - i) * 86400_000);
    const k = dayKey(d.toISOString());
    const l = cur.list.filter((r) => dayKey(r.created_at) === k);
    return { k, pub: l.filter(isPub).length, other: l.filter((r) => !isPub(r)).length };
  });
  const maxDay = Math.max(1, ...daily.map((d) => d.pub + d.other));
  const top = pubRows.filter((r) => r.views).sort((a, b) => Number(b.views) - Number(a.views)).slice(0, 5);
  const byKind = cur.sec.kinds.map((k) => ({ k, n: cur.list.filter((r) => r.kind === k).length, pub: cur.list.filter((r) => r.kind === k && isPub(r)).length })).filter((x) => x.n);
  const policy = cur.sec.policy ? st.policy[cur.sec.policy] : null;
  const link = (patch: Record<string, string>) => `/admin/performance?${new URLSearchParams({ s: cur.sec.key, range, ...patch })}`;

  return (
    <>
      <PageHeader title="أداء الأقسام" description="لكل قسم: كم دخل، كم نُشر وكم توقف ولماذا، المشاهدات وأفضل ساعة، وروابط إعداداته في مكان واحد." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(Object.keys(RANGES) as Range[]).map((r) => (
          <Link key={r} href={link({ range: r })} className={cn("rounded-md border px-3 py-1.5 text-sm", r === range ? "border-primary bg-primary/10 font-semibold" : "border-border text-muted-foreground hover:bg-secondary")}>
            {RANGES[r].label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((x) => (
          <Link
            key={x.sec.key}
            href={link({ s: x.sec.key })}
            className={cn("rounded-2xl border bg-card p-4 shadow-xs transition-colors", x === cur ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/40")}
          >
            <p className="text-sm font-semibold">{x.sec.label}</p>
            <p className="num mt-2 text-2xl font-bold">{x.pub}</p>
            <p className="text-[11px] text-muted-foreground">
              نُشر من {x.total} · نجاح {pct(x.pub, x.pub + x.failed)}%
            </p>
            {!x.sec.enabled(st) && <p className="mt-1 text-[11px] text-gold">القسم مطفأ</p>}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={BarChart3} label="دخل" value={cur.total} />
        <Kpi icon={CheckCircle2} label="نُشر" value={cur.pub} tone="text-success" />
        <Kpi icon={Inbox} label="ينتظر موافقتك" value={cur.pending} tone="text-primary" />
        <Kpi icon={XCircle} label="توقف / فشل" value={`${cur.stopped} / ${cur.failed}`} tone={cur.failed ? "text-destructive" : undefined} />
        <Kpi icon={Eye} label="متوسط المشاهدات" value={cur.avgViews ?? "—"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Box title={`كل يوم — ${RANGES[range].label}`} className="xl:col-span-2">
          <div className="flex h-36 items-end gap-1" dir="ltr">
            {daily.map((d) => (
              <div key={d.k} className="flex flex-1 flex-col-reverse overflow-hidden rounded-t" style={{ height: `${((d.pub + d.other) / maxDay) * 130 + 2}px` }} title={`${d.k}: ${d.pub} نُشر`}>
                <div className="bg-primary" style={{ flexGrow: d.pub }} />
                <div className="bg-zinc-300 dark:bg-zinc-600" style={{ flexGrow: d.other }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {byKind.map((x) => (
              <span key={x.k} className="rounded-full bg-secondary px-3 py-1 text-xs">
                {POST_KIND_LABEL[x.k]} <b className="num ms-1">{x.pub}</b>/<span className="num">{x.n}</span>
              </span>
            ))}
          </div>
        </Box>

        <Box title="الإعدادات والسياسة">
          {policy ? (
            <p className="mb-3 text-sm">
              سياسة النشر: <b>{POLICY_MODE_LABEL[policy.mode]}</b>
              {policy.mode === "score" && (
                <span className="num text-muted-foreground"> — تلقائي من {policy.auto}، موافقة من {policy.approve}</span>
              )}
            </p>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">يُنشر حسب مواعيده بدون سياسة تقييم.</p>
          )}
          <ul className="space-y-1.5">
            {cur.sec.settings.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">
                  <Settings2 className="h-4 w-4 text-primary" /> {l.label}
                </Link>
              </li>
            ))}
            {policy && (
              <li>
                <Link href="/admin/rules" className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">
                  <Settings2 className="h-4 w-4 text-primary" /> سياسة النشر
                </Link>
              </li>
            )}
          </ul>
        </Box>

        <Box title="ساعات النشر" className="xl:col-span-2">
          <div className="flex h-24 items-end gap-0.5" dir="ltr">
            {byHour.map((l, h) => (
              <div key={h} className="flex flex-1 flex-col items-center gap-1">
                <div className={cn("w-full rounded-t", h === bestHour && pubRows.length ? "bg-gold" : "bg-primary/60")} style={{ height: `${(l.length / maxHour) * 70 + 2}px` }} title={`${h}:00 — ${l.length}`} />
                <span className="num text-[9px] text-muted-foreground">{h % 3 === 0 ? h : ""}</span>
              </div>
            ))}
          </div>
          {pubRows.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-gold" /> أفضل ساعة{hourViews.some(Boolean) ? " بالمشاهدات" : " بعدد المنشورات"}: <b className="num text-foreground">{String(bestHour).padStart(2, "0")}:00</b> ({tz})
            </p>
          )}
        </Box>

        <Box title="الأكثر مشاهدة">
          <ul className="space-y-2">
            {top.map((r, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className="num w-12 shrink-0 font-bold text-primary">{r.views}</span>
                <span className="min-w-0 flex-1 truncate">{r.title || r.body.replace(/[*_`<>]/g, "").slice(0, 80)}</span>
              </li>
            ))}
            {!top.length && <li className="text-sm text-muted-foreground">لا مشاهدات مسجلة في هذه المدة</li>}
          </ul>
        </Box>
      </div>
    </>
  );
}

function Kpi({ icon: Icon, label, value, tone }: { icon: typeof Eye; label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10">
          <Icon className={cn("h-4 w-4 text-primary", tone)} />
        </span>
        {label}
      </div>
      <p className={cn("num mt-3 text-2xl font-bold", tone)}>{value}</p>
    </div>
  );
}

function Box({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-5 shadow-xs", className)}>
      <h2 className="mb-4 font-bold">{title}</h2>
      {children}
    </section>
  );
}
