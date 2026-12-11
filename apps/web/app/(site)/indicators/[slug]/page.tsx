import { ChevronLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SymbolLogo } from "@/components/market/symbol-logo";
import { indicatorBySlug, INDICATORS } from "@/config/indicators";
import { marketHref, marketOf } from "@/config/markets";
import { breadcrumbLd, JsonLd } from "@/lib/jsonld";
import { ogImageUrl, pageMeta } from "@/lib/seo";

// محتوى ثابت بالكامل: يُبنى مرة واحدة ولا يُعاد إلا مع النشر
export const dynamicParams = false;

export function generateStaticParams() {
  return INDICATORS.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const i = indicatorBySlug((await params).slug);
  if (!i) return {};
  return pageMeta({
    title: `${i.name.ar} — ماذا يقيس ومتى يصدر وكيف يحرك الذهب والدولار`,
    description: i.summary.ar,
    path: `/indicators/${i.slug}`,
    keywords: [i.code, i.name.ar, `موعد ${i.code}`, `تأثير ${i.code} على الذهب`],
    image: ogImageUrl(i.name.ar, "دليل البيانات الاقتصادية"),
  });
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border pt-6">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function IndicatorPage({ params }: { params: Promise<{ slug: string }> }) {
  const i = indicatorBySlug((await params).slug);
  if (!i) notFound();
  const path = `/indicators/${i.slug}`;
  const affects = i.affects.map((s) => marketOf(s)).filter((m): m is NonNullable<typeof m> => !!m);
  const related = i.related.map(indicatorBySlug).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <article className="container py-8 md:py-12">
      <JsonLd data={breadcrumbLd([["الرئيسية", "/"], ["أدوات التداول", "/tools"], [i.code, path]])} />
      <div className="mx-auto max-w-[760px] space-y-8">
        <nav className="flex items-center gap-1 text-[13px] text-muted-foreground">
          <Link href="/tools" className="hover:text-primary">أدوات التداول</Link>
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>{i.code}</span>
        </nav>
        <header>
          <span className="num rounded bg-secondary px-2 py-0.5 text-sm font-bold">{i.code}</span>
          <h1 className="mt-3 text-[28px] font-bold leading-tight md:text-[34px]">{i.name.ar}</h1>
          <p className="mt-3 text-[17px] leading-8 text-muted-foreground">{i.summary.ar}</p>
        </header>
        <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-secondary p-5 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">الجهة المُصدِرة</dt><dd className="mt-1 font-semibold">{i.agency.ar}</dd></div>
          <div><dt className="text-muted-foreground">التكرار</dt><dd className="mt-1 font-semibold">{i.frequency.ar}</dd></div>
          <div className="sm:col-span-3"><dt className="text-muted-foreground">موعد الصدور</dt><dd className="mt-1 leading-7">{i.when.ar} {i.time.ar}</dd></div>
        </dl>
        <Block title="ماذا يقيس؟"><p className="leading-8">{i.what.ar}</p></Block>
        <Block title="لماذا يحرك السوق؟"><p className="leading-8">{i.why.ar}</p></Block>
        <Block title="ماذا تراقب عند الصدور">
          <ul className="list-disc space-y-2 ps-5 leading-7">
            {i.watch.ar.map((w) => <li key={w}>{w}</li>)}
          </ul>
        </Block>
        {affects.length > 0 && (
          <Block title="الأسواق الأكثر تأثراً">
            <div className="flex flex-wrap gap-2">
              {affects.map((m) => (
                <Link key={m.symbol} href={marketHref(m.symbol)} className="flex min-h-11 items-center gap-2 rounded-pill border border-border py-1.5 pe-4 ps-1.5 text-sm font-semibold hover:border-primary">
                  <SymbolLogo symbol={m.symbol} size={24} />
                  <span className="num">{m.symbol}</span>
                </Link>
              ))}
            </div>
          </Block>
        )}
        <a href={i.official.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          {i.official.label.ar} <ExternalLink className="h-3.5 w-3.5" />
        </a>
        {related.length > 0 && (
          <Block title="أدلة ذات صلة">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {related.map((r) => (
                <Link key={r.slug} href={`/indicators/${r.slug}`} className="rounded-xl border border-border p-4 hover:border-primary">
                  <span className="num text-xs font-bold text-muted-foreground">{r.code}</span>
                  <p className="mt-1 font-semibold leading-6">{r.name.ar}</p>
                </Link>
              ))}
            </div>
          </Block>
        )}
        <p className="text-xs leading-6 text-muted-foreground">شرح تعليمي عام وليس توصية. المواعيد الدقيقة من الجهة الرسمية؛ المفكرة الاقتصادية في <Link href="/feed" className="text-primary">صفحة الأخبار</Link>.</p>
      </div>
    </article>
  );
}
