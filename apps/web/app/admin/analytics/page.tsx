import Link from "next/link";
import { cn } from "@/lib/utils";
import { FunnelTab } from "./_tabs/funnel";
import { LinksTab } from "./_tabs/links";
import { PerformanceTab } from "./_tabs/performance";

export const metadata = { title: "التحليلات" };

// صفحة واحدة بثلاثة تبويبات بدل ثلاث صفحات منفصلة (أداء الأقسام، مسار التحويل، الروابط والنقرات)
const TABS = [
  { id: "performance", label: "أداء الأقسام" },
  { id: "funnel", label: "مسار التحويل" },
  { id: "links", label: "الروابط والنقرات" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ tab?: string; p?: string; s?: string; range?: string }> }) {
  const q = await searchParams;
  const tab: TabId = TABS.some((t) => t.id === q.tab) ? (q.tab as TabId) : "performance";
  const params = Promise.resolve(q);
  return (
    <>
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border" aria-label="أقسام التحليلات">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/analytics?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={cn("-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold", t.id === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "funnel" ? <FunnelTab searchParams={params} /> : tab === "links" ? <LinksTab /> : <PerformanceTab searchParams={params} />}
    </>
  );
}
