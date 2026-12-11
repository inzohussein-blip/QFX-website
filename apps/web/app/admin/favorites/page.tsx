import type { PostKind } from "@qfx/shared";
import { Star } from "lucide-react";
import Link from "next/link";
import { PostLog, type LogPost } from "@/components/admin/flow/post-log";
import { PageHeader } from "@/components/admin/ui";
import { fmtDateTime } from "@/lib/admin/format";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";
import { cn } from "@/lib/utils";

export const metadata = { title: "المفضلة" };

const TABS: { key: string; label: string; kinds: PostKind[] }[] = [
  { key: "news", label: "الأخبار المهمة", kinds: ["news"] },
  { key: "agenda", label: "الأجندة المهمة", kinds: ["agenda", "event_alert", "event_result", "outlook"] },
  { key: "analysis", label: "التحليلات المهمة", kinds: ["signal", "tradingview", "mt5", "manual"] },
  { key: "all", label: "كل المفضلة", kinds: [] },
];

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const { tab: tq = "news" } = await searchParams;
  const tab = TABS.find((t) => t.key === tq) ?? TABS[0];

  const [{ data }, { data: allStarred }] = await Promise.all([
    (tab.kinds.length ? ctx.db.from("posts").select("*").eq("starred", true).in("kind", tab.kinds) : ctx.db.from("posts").select("*").eq("starred", true))
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.db.from("posts").select("kind").eq("starred", true).limit(2000),
  ]);
  const countOf = (kinds: PostKind[]) => (allStarred ?? []).filter((r) => !kinds.length || kinds.includes(r.kind as PostKind)).length;
  const posts: LogPost[] = ((data ?? []) as Omit<LogPost, "createdLabel">[]).map((p) => ({ ...p, createdLabel: fmtDateTime(p.created_at, s.general.timezone) }));
  const destLabels = Object.fromEntries(s.destinations.map((d) => [d.id, d.label]));

  return (
    <>
      <PageHeader title="المفضلة" description="المهم فقط: الأخبار والأجندة والتحليلات التي علّمتها بالنجمة ⭐ من سجل التدفق أو غرفة الأخبار." />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/favorites?tab=${t.key}`}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm whitespace-nowrap",
              t === tab ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            <span className="num rounded-full bg-secondary px-1.5 text-[10px]">{countOf(t.kinds)}</span>
          </Link>
        ))}
      </nav>
      {posts.length ? (
        <PostLog posts={posts} canEdit={canEdit(ctx.role)} destLabels={destLabels} live={false} />
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          <Star className="mx-auto mb-2 h-6 w-6 text-gold" />
          لا شيء هنا بعد. افتح <Link href="/admin/flow" className="text-primary hover:underline">التدفق والسجل</Link> واضغط النجمة بجانب أي منشور مهم.
        </div>
      )}
    </>
  );
}
