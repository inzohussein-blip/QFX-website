import type { Metadata } from "next";
import { ArticleCard } from "@/components/blog/article-card";
import { PageTitle } from "@/components/page-title";
import { breadcrumbLd, JsonLd } from "@/lib/jsonld";
import { getPublishedArticles } from "@/lib/articles";
import { pageMeta } from "@/lib/seo";
import { BlogFilter } from "@/components/blog/blog-filter";

export const revalidate = 3600;

export const metadata: Metadata = pageMeta({
  title: "المقالات",
  description: "مقالات تعليمية وتحليلية عن الفوركس والذهب وإدارة رأس المال واستراتيجيات التداول — بالعربية ومن فريق QFX.",
  path: "/blog",
  keywords: "blog",
});

export default async function BlogPage() {
  const all = await getPublishedArticles({ limit: 60 });
  const cats = [...new Set(all.map((a) => a.category))];
  const featured = all.find((a) => a.featured) ?? all[0];
  return (
    <div className="container space-y-10 py-8 md:py-12">
      <JsonLd data={breadcrumbLd([["الرئيسية", "/"], ["المقالات", "/blog"]])} />
      <PageTitle title="المقالات" text="تعلّم التداول خطوة بخطوة: أساسيات، استراتيجيات، إدارة مخاطر، وقراءة للأسواق." />
      {all.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">لا توجد مقالات منشورة بعد.</p>
      ) : (
        <BlogFilter cats={cats}>
          {featured && (
            <div className="blog-featured border-b border-border pb-10">
              <ArticleCard a={featured} big />
            </div>
          )}
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {all.map((a) => (
              <div key={a.id} data-cat={a.category} data-featured={a === featured ? "1" : undefined}>
                <ArticleCard a={a} />
              </div>
            ))}
          </div>
        </BlogFilter>
      )}
    </div>
  );
}
