import type { Metadata } from "next";
import { getSiteLinks } from "@/lib/site-settings";
import { pageMeta } from "@/lib/seo";
import { CommunityFeed } from "@/components/feed/community-feed";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";
import { getNews } from "@/lib/data";

export const metadata: Metadata = pageMeta({
  title: "الأفكار والأخبار",
  description: "التحليلات الفنية اليومية وأخبار المفكرة الاقتصادية مقسّمة حسب الأصول: عملات، ذهب، نفط.",
  path: "/feed",
  keywords: "feed",
});

export const revalidate = 900;

export default async function FeedPage() {
  const links = await getSiteLinks();
  const { data, demo } = await getNews(100);
  return (
    <div className="container space-y-8 py-8 md:py-12">
      <PageTitle title="الأفكار والأخبار" text="تحليلات يومية وتنبيهات المفكرة الاقتصادية — تصل هنا وفي قناة التيليجرام فور نشرها." />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <CommunityFeed initial={data} demo={demo} />
        <aside className="space-y-4">
          <div className="sticky top-20 glass-card rounded-2xl bg-panel p-6 text-panel-foreground">
            <h3 className="text-xl font-bold">انضم للقناة</h3>
            <p className="mt-2 text-sm leading-7 text-panel-muted">
              فعّل الإشعارات في قناة التيليجرام لتصلك التوصيات وتنبيهات الأخبار عالية التأثير قبل صدورها.
            </p>
            {links.telegramUrl && (
              <a href={links.telegramUrl} target="_blank" rel="noopener" className={buttonVariants({ size: "pill", className: "mt-5 w-full" })}>
                فتح تيليجرام
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
