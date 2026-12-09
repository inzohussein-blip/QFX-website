import { LinksTable, NewLinkForm, type LinkRow } from "@/components/admin/links-ui";
import { PageHeader, Section } from "@/components/admin/ui";
import { siteConfig } from "@/config/site";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { LINK_CHANNELS, type TrackedLink } from "@/lib/links";

export const metadata = { title: "الروابط والنقرات" };

const DAY = 86_400_000;

interface Click {
  link_id: string;
  country: string | null;
  device: string | null;
  referrer: string | null;
  created_at: string;
}

export default async function LinksPage() {
  const ctx = (await getAdminContext())!;
  const now = Date.now();
  const since = new Date(now - 60 * DAY).toISOString();
  const [{ data: links }, { data: clicks }, { data: leads }] = await Promise.all([
    ctx.db.from("tracked_links").select("*").order("created_at", { ascending: false }),
    // أعمدة قليلة فقط، وآخر 60 يوماً (30 للعرض + 30 للمقارنة)
    ctx.db.from("link_clicks").select("link_id, country, device, referrer, created_at").gte("created_at", since).limit(50000),
    ctx.db.from("leads").select("referral_source, created_at").gte("created_at", new Date(now - 30 * DAY).toISOString()),
  ]);
  const all = (clicks ?? []) as Click[];
  const leadsByRef = new Map<string, number>();
  for (const l of leads ?? []) if (l.referral_source) leadsByRef.set(l.referral_source, (leadsByRef.get(l.referral_source) ?? 0) + 1);

  const cut30 = now - 30 * DAY;
  const rows: LinkRow[] = ((links ?? []) as TrackedLink[]).map((l) => {
    const mine = all.filter((c) => c.link_id === l.id);
    const cur = mine.filter((c) => Date.parse(c.created_at) >= cut30);
    const countries = new Map<string, number>();
    for (const c of cur) if (c.country) countries.set(c.country, (countries.get(c.country) ?? 0) + 1);
    const spark = Array.from({ length: 14 }, (_, i) => {
      const from = now - (14 - i) * DAY;
      return cur.filter((c) => {
        const t = Date.parse(c.created_at);
        return t >= from && t < from + DAY;
      }).length;
    });
    return {
      ...l,
      channelLabel: LINK_CHANNELS[l.channel] ?? l.channel,
      url: `${siteConfig.url}/${l.kind === "go" ? "go" : "r"}/${l.code}`,
      clicks: cur.length,
      prev: mine.length - cur.length,
      mobilePct: cur.length ? Math.round((cur.filter((c) => c.device === "mobile").length / cur.length) * 100) : 0,
      leads: l.kind === "ref" ? (leadsByRef.get(l.code) ?? 0) : null,
      topCountries: [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(" · "),
      spark,
    };
  });

  // ملخص حسب القناة (القمع: نقرات → طلبات انضمام من روابط الإحالة)
  const byChannel = new Map<string, { clicks: number; leads: number }>();
  for (const r of rows) {
    const x = byChannel.get(r.channelLabel) ?? { clicks: 0, leads: 0 };
    x.clicks += r.clicks;
    x.leads += r.leads ?? 0;
    byChannel.set(r.channelLabel, x);
  }
  const channels = [...byChannel.entries()].sort((a, b) => b[1].clicks - a[1].clicks);
  const total = rows.reduce((a, r) => a + r.clicks, 0);
  const refs = new Map<string, number>();
  for (const c of all) if (c.referrer && Date.parse(c.created_at) >= cut30) refs.set(c.referrer, (refs.get(c.referrer) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="الروابط والنقرات"
        description="روابط قصيرة لكل قناة: /go للتسجيل عند الوسيط و/r للإحالات. تعرف أي قناة تجلب عملاء فعلاً — بدون كوكيز ولا بيانات شخصية (الدولة ونوع الجهاز فقط)."
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground">نقرات آخر 30 يوماً</p>
          <p className="num mt-1 text-2xl font-bold">{total.toLocaleString("en")}</p>
        </div>
        {channels.slice(0, 3).map(([name, v]) => (
          <div key={name} className="rounded-xl border border-border p-4">
            <p className="text-xs text-muted-foreground">{name}</p>
            <p className="num mt-1 text-2xl font-bold">{v.clicks.toLocaleString("en")}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary" style={{ width: `${total ? (v.clicks / total) * 100 : 0}%` }} />
            </div>
            {v.leads > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{v.leads} طلب انضمام · تحويل {((v.leads / Math.max(1, v.clicks)) * 100).toFixed(1)}%</p>}
          </div>
        ))}
      </div>
      {canEdit(ctx.role) && (
        <div className="mb-6">
          <Section title="رابط جديد" description="مثال: /go/telegram-bio في بايو القناة، /go/ig-story في الستوري، و/r/اسم-الشريك لكل شريك.">
            <NewLinkForm channels={LINK_CHANNELS} />
          </Section>
        </div>
      )}
      <LinksTable rows={rows} canEdit={canEdit(ctx.role)} />
      {refs.size > 0 && (
        <p className="mt-4 text-xs text-muted-foreground">
          أبرز المواقع المُحيلة: <span dir="ltr">{[...refs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} (${n})`).join(" · ")}</span>
        </p>
      )}
    </>
  );
}
