import { POST_KIND_LABEL, type PostKind, type PostStatus } from "@qfx/shared";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";

export const metadata = { title: "خريطة المسار" };

const RANGES = { "24h": { label: "24 ساعة", ms: 86400_000 }, "7d": { label: "7 أيام", ms: 7 * 86400_000 }, "30d": { label: "30 يوماً", ms: 30 * 86400_000 } } as const;
type Range = keyof typeof RANGES;

interface Row {
  kind: PostKind;
  status: PostStatus;
  source: string | null;
  reason: string | null;
  results: { dest: string; ok: boolean }[] | null;
}

/** أين تذهب كل قطعة محتوى: من أي مصدر دخلت، أين توقفت، وأين نُشرت */
export default async function FlowMapPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const { range: rq = "24h" } = await searchParams;
  const range: Range = rq in RANGES ? (rq as Range) : "24h";
  const since = new Date(Date.now() - RANGES[range].ms).toISOString();
  const { data } = await ctx.db.from("posts").select("kind, status, source, reason, results").gte("created_at", since).limit(5000);
  const rows = (data ?? []) as Row[];

  // المصادر: اسم المصدر، أو نوع المنشور لما ليس له مصدر (يدوي، تحية، ...)
  const srcMap = new Map<string, { n: number; pub: number }>();
  const isPub = (r: Row) => r.status === "published" || r.status === "partial";
  for (const r of rows) {
    const key = r.source?.startsWith("⚡") ? r.source : r.source || POST_KIND_LABEL[r.kind] || r.kind;
    const c = srcMap.get(key) ?? { n: 0, pub: 0 };
    c.n++;
    if (isPub(r)) c.pub++;
    srcMap.set(key, c);
  }
  const sources = [...srcMap.entries()].sort((a, b) => b[1].n - a[1].n);
  const maxSrc = Math.max(1, ...sources.map(([, c]) => c.n));

  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const scenarioStop = (r: Row) => r.status === "filtered" && Boolean(r.reason?.startsWith("⚡"));
  const pairsStop = (r: Row) => r.status === "filtered" && r.reason === "لا يؤثر على أزواجك";
  const stages: { label: string; n: number; hint: string; tone: string; href?: string }[] = [
    { label: "انفلتر بالقواعد أو النوع", n: count((r) => r.status === "filtered" && !scenarioStop(r) && !pairsStop(r)), hint: "الكلمات الممنوعة، الأنواع المطفأة، الحد الأدنى للتقييم", tone: "bg-zinc-400", href: "/admin/flow?status=filtered" },
    { label: "لا يؤثر على أزواجك", n: count(pairsStop), hint: "خيار «أزواجي فقط» في شكل الخبر", tone: "bg-zinc-400", href: "/admin/settings#news_style" },
    { label: "مكرر", n: count((r) => r.status === "duplicate"), hint: "نفس الخبر من مصدر آخر خلال المدة المحددة", tone: "bg-zinc-400", href: "/admin/flow?status=duplicate" },
    { label: "تولّاه سيناريو", n: count(scenarioStop), hint: "سيناريو فيه «أوقف المسار الطبيعي»", tone: "bg-violet-500", href: "/admin/scenarios" },
    { label: "ينتظر موافقتك", n: count((r) => r.status === "pending"), hint: "سياسة النشر، الإيقاف المؤقت، أو ساعات الهدوء", tone: "bg-primary", href: "/admin/review" },
    { label: "مرفوض", n: count((r) => r.status === "rejected"), hint: "رفضه أحد الفريق", tone: "bg-zinc-400", href: "/admin/flow?status=rejected" },
    { label: "مجدول", n: count((r) => r.status === "scheduled"), hint: "سيُنشر في وقته", tone: "bg-sky-500", href: "/admin/calendar" },
    { label: "نُشر", n: count(isPub), hint: "وصل لقناة واحدة على الأقل", tone: "bg-success", href: "/admin/flow?status=published" },
    { label: "فشل", n: count((r) => r.status === "failed"), hint: "لم يصل لأي قناة — راجع الخطأ في السجل", tone: "bg-destructive", href: "/admin/flow?status=failed" },
  ];
  const maxStage = Math.max(1, ...stages.map((x) => x.n));

  const dests = s.destinations.map((d) => {
    let ok = 0;
    let fail = 0;
    for (const r of rows) for (const res of r.results ?? []) {
      if (res.dest !== d.id) continue;
      if (res.ok) ok++;
      else fail++;
    }
    return { ...d, ok, fail };
  });
  const activeScenarios = s.scenarios.filter((x) => x.enabled).length;

  const checks = [
    { label: "النشر التلقائي", on: !s.general.paused, off: "متوقف — كل شيء ينتظر موافقتك", href: "/admin/settings#general" },
    { label: "الأخبار", on: s.news.enabled, off: "مطفأة", href: "/admin/settings#news" },
    { label: `السيناريوهات (${activeScenarios})`, on: activeScenarios > 0, off: "لا يوجد سيناريو مفعّل", href: "/admin/scenarios" },
    { label: "TradingView", on: s.tradingview.enabled, off: "مطفأ", href: "/admin/settings#tradingview" },
  ];

  return (
    <>
      <PageHeader title="خريطة المسار" description="الطريق الذي يسلكه كل محتوى: من أين دخل، أين توقف ولماذا، وفي أي قناة نُشر. اضغط أي مرحلة لتفتح تفاصيلها." />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(Object.keys(RANGES) as Range[]).map((k) => (
          <Link key={k} href={`/admin/flow-map?range=${k}`} className={cn("rounded-md border px-3 py-1.5 text-sm", k === range ? "border-primary bg-primary/10 font-semibold" : "border-border text-muted-foreground hover:bg-secondary")}>
            {RANGES[k].label}
          </Link>
        ))}
        <span className="ms-auto flex flex-wrap gap-2">
          {checks.map((c) => (
            <Link key={c.label} href={c.href} title={c.on ? "يعمل" : c.off} className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs", c.on ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>
              <i className={cn("h-1.5 w-1.5 rounded-full", c.on ? "bg-success" : "bg-zinc-400")} /> {c.label}
            </Link>
          ))}
        </span>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1.2fr_auto_1fr]">
        <Column title="① المصادر" sub={`${rows.length} عنصر دخل`}>
          {sources.map(([name, c]) => (
            <li key={name} className="px-4 py-2.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">{name}</span>
                <span className="num shrink-0 text-xs text-muted-foreground">
                  <b className="text-foreground">{c.n}</b> · {c.pub} نُشر
                </span>
              </div>
              <Bar value={c.n} max={maxSrc} part={c.pub} />
            </li>
          ))}
          {!sources.length && <li className="px-4 py-8 text-center text-sm text-muted-foreground">لا محتوى في هذه المدة</li>}
        </Column>

        <Arrow />

        <Column title="② المعالجة" sub="القواعد ← كشف المكرر ← السيناريوهات ← سياسة النشر">
          {stages.map((st) => (
            <li key={st.label}>
              <Link href={st.href ?? "#"} className="block px-4 py-2.5 hover:bg-secondary/60">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <i className={cn("h-2.5 w-2.5 shrink-0 rounded-full", st.tone)} />
                    {st.label}
                  </span>
                  <b className="num">{st.n}</b>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-secondary">
                  <div className={cn("h-full", st.tone)} style={{ width: `${(st.n / maxStage) * 100}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{st.hint}</p>
              </Link>
            </li>
          ))}
        </Column>

        <Arrow />

        <Column title="③ قنوات النشر" sub={`${dests.filter((d) => d.enabled).length} مفعّلة من ${dests.length}`}>
          {dests.map((d) => (
            <li key={d.id} className={cn("px-4 py-2.5", !d.enabled && "opacity-50")}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-medium">{d.label}</span>
                <span className="num shrink-0 text-xs">
                  <span className="text-success">{d.ok} ✓</span>
                  {d.fail > 0 && <span className="ms-2 text-destructive">{d.fail} ✗</span>}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground" dir="auto">
                {d.chat_id} · {d.kinds === "all" ? "كل الأنواع" : d.kinds.map((k) => POST_KIND_LABEL[k]).join("، ")}
                {d.lang ? ` · ${d.lang}` : ""}
                {!d.enabled && " · متوقفة"}
              </p>
            </li>
          ))}
          {!dests.length && (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground">
              لا قنوات — <Link href="/admin/settings#destinations" className="text-primary hover:underline">أضف قناة</Link>
            </li>
          )}
        </Column>
      </div>

      {s.scenarios.length > 0 && (
        <div className="mt-6 rounded-lg border border-border bg-card p-4">
          <p className="mb-2 font-semibold">⚡ السيناريوهات على المسار</p>
          <div className="flex flex-wrap gap-2">
            {s.scenarios.map((sc) => (
              <Link key={sc.id} href="/admin/scenarios" className={cn("rounded-full border px-3 py-1 text-xs", sc.enabled ? "border-violet-500/40 bg-violet-500/10" : "border-border text-muted-foreground line-through")}>
                {sc.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Column({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <h2 className="font-bold">{title}</h2>
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      </div>
      <ul className="divide-y divide-border/60">{children}</ul>
    </section>
  );
}

function Bar({ value, max, part }: { value: number; max: number; part: number }) {
  return (
    <div className="mt-1.5 flex h-1.5 overflow-hidden rounded bg-secondary" style={{ width: `${Math.max(6, (value / max) * 100)}%` }}>
      <div className="h-full bg-success" style={{ width: `${value ? (part / value) * 100 : 0}%` }} />
      <div className="h-full flex-1 bg-zinc-300 dark:bg-zinc-600" />
    </div>
  );
}

function Arrow() {
  return (
    <div className="flex items-center justify-center text-muted-foreground">
      <ArrowLeft className="hidden h-6 w-6 lg:block" />
      <ArrowLeft className="h-5 w-5 -rotate-90 lg:hidden" />
    </div>
  );
}
