import { DIRECTION_LABEL, NEWS_KIND_LABEL } from "@qfx/shared";
import { BadgeCheck, ChevronLeft, Zap } from "lucide-react";
import { EditableSections, EditableText } from "@/components/site-editor/editor";
import { WhyGrid } from "@/components/landing/why-grid";
import type { Metadata } from "next";
import { getSiteLinks } from "@/lib/site-settings";
import Link from "next/link";
import { ArticleCard } from "@/components/blog/article-card";
import { getPublishedArticles } from "@/lib/articles";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { HeroSearch } from "@/components/landing/hero-search";
import { LeadForm } from "@/components/landing/lead-form";
import { Steps } from "@/components/landing/steps";
import { IdeaCard } from "@/components/market/idea-card";
import { SymbolLogo } from "@/components/market/symbol-logo";
import { fmtPrice } from "@/components/market/price";
import { StatusChip } from "@/components/signals/signal-card";
import { marketHref } from "@/config/markets";
import { MarketSummary, type SummaryItem } from "@/components/market/market-summary";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { getNews, getSignalStats, getSignals } from "@/lib/data";
import { getMarkets } from "@/lib/market-data";
import { cn, timeAgo } from "@/lib/utils";

export const revalidate = 300;

export const metadata: Metadata = { ...pageMeta({ title: siteConfig.title, description: siteConfig.description, path: "/", keywords: "home" }), title: { absolute: siteConfig.title } };

function SectionTitle({ href, k }: { href: string; k: string }) {
  return (
    <h2 className="mb-4 text-[22px] font-bold leading-tight md:mb-6 md:text-[34px]">
      <Link href={href} className="group inline-flex items-center gap-1">
        <EditableText k={k} />
        <ChevronLeft className="h-7 w-7 transition-transform group-hover:-translate-x-1" />
      </Link>
    </h2>
  );
}

export default async function HomePage() {
  const links = await getSiteLinks();
  const [{ series, demo }, { data: signals }, { data: stats }, { data: news }, articles] = await Promise.all([
    getMarkets(),
    getSignals(12),
    getSignalStats(),
    getNews(8),
    getPublishedArticles({ limit: 3 }),
  ]);
  const items: SummaryItem[] = series.map((s) => ({
    symbol: s.meta.symbol,
    name: s.meta.name,
    category: s.meta.category,
    digits: s.meta.digits,
    last: s.last,
    change: s.change,
    changePct: s.changePct,
    candles: s.candles.slice(-300),
    spark: s.candles.slice(-48).map((c) => c.close),
  }));
  const bySym = new Map(series.map((s) => [s.meta.symbol, s]));
  const ideas = signals.slice(0, 6);

  const hero = (
    <section className="hero-section relative overflow-hidden bg-hero text-hero-foreground">
      <svg className="hero-art absolute inset-0 h-full w-full opacity-60" viewBox="0 0 1440 640" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="hero-g" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.35" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 520 L120 470 L220 495 L340 400 L460 430 L580 330 L700 360 L820 250 L940 290 L1060 190 L1180 220 L1300 120 L1440 150 L1440 640 L0 640Z" fill="url(#hero-g)" />
        <path d="M0 520 L120 470 L220 495 L340 400 L460 430 L580 330 L700 360 L820 250 L940 290 L1060 190 L1180 220 L1300 120 L1440 150" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
      <div className="container relative flex flex-col justify-center pb-8 pt-6 md:min-h-[640px] md:py-20">
        <h1 className="max-w-4xl text-[36px] font-black leading-[1.15] tracking-tight sm:text-[52px] md:text-[88px]">
          <EditableText k="hero.title1" />
          <br />
          <EditableText k="hero.title2" className="brand-accent" />
        </h1>
        <EditableText as="p" k="hero.subtitle" multiline className="mt-4 block max-w-xl text-base leading-7 text-hero-muted md:mt-6 md:text-xl md:leading-8" />
        {/* البحث موجود في الهيدر على الجوال */}
        <div className="mt-10 hidden md:block">
          <HeroSearch />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center md:mt-6">
          <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={cn(buttonVariants({ size: "pill" }), "px-4 max-sm:text-[14px]")}>
            <EditableText k="hero.cta1" />
          </a>
          <Link href="/signals" className="inline-flex h-11 items-center justify-center rounded-pill px-4 text-[14px] font-semibold text-hero-foreground sm:px-6 sm:text-[15px] ring-1 ring-hero-foreground/30 hover:bg-hero-foreground/10">
            <EditableText k="hero.cta2" />
          </Link>
        </div>
        <dl className="mt-6 grid max-w-2xl grid-cols-3 gap-4 border-t border-hero-foreground/15 pt-4 md:mt-14 md:gap-6 md:pt-6">
          {[
            [stats.win_rate === null ? "—" : `${stats.win_rate}%`, "hero.stat1"],
            [`${stats.total_pips > 0 ? "+" : ""}${stats.total_pips}`, "hero.stat2"],
            [String(stats.total), "hero.stat3"],
          ].map(([v, k]) => (
            <div key={k}>
              <dt className="text-xs text-hero-muted md:text-sm">
                <EditableText k={k} />
              </dt>
              <dd className="num mt-1 text-xl font-bold md:text-3xl">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href="/performance" className="mt-4 inline-flex w-fit items-center gap-1 text-sm font-semibold text-hero-muted underline-offset-4 hover:text-hero-foreground hover:underline">
          شاهد سجل الأداء الكامل ←
        </Link>
      </div>
    </section>
  );

  const market = (
    <div className="container pt-8 md:pt-20">
      <MarketSummary items={items} title={<EditableText k="market.title" />} />
      {demo && <p className="mt-3 text-xs text-muted-foreground">أسعار توضيحية — تعذّر الوصول لمصدر الأسعار مؤقتاً.</p>}
    </div>
  );

  const ideasNode = (
    <section className="container pt-10 md:pt-24">
      <SectionTitle href="/signals" k="ideas.title" />
      {/* الجوال: آخر 3 توصيات كقائمة مختصرة */}
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border sm:hidden">
        {ideas.slice(0, 3).map((x) => {
          const d = bySym.get(x.symbol)?.meta.digits ?? 5;
          return (
            <li key={x.id}>
              <Link href={marketHref(x.symbol)} className="flex items-center gap-3 px-3 py-3 active:bg-secondary/60">
                <SymbolLogo symbol={x.symbol} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="num font-bold">{x.symbol}</span>
                    <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-bold", x.direction === "BUY" ? "bg-success text-on-success" : "bg-destructive text-on-destructive")}>{DIRECTION_LABEL[x.direction]}</span>
                  </span>
                  <span className="num mt-0.5 block text-xs text-muted-foreground">@ {fmtPrice(Number(x.entry_price), d)} • {timeAgo(x.created_at)}</span>
                </span>
                <StatusChip status={x.status} />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
        {ideas.map((s) => {
          const m = bySym.get(s.symbol);
          return (
            <div key={s.id}>
              <IdeaCard signal={s} spark={(m?.candles ?? []).slice(-60).map((c) => c.close)} digits={m?.meta.digits ?? 5} />
            </div>
          );
        })}
      </div>
    </section>
  );

  const newsNode = (
    <section className="container grid grid-cols-1 gap-10 pt-10 md:pt-24 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div>
        <SectionTitle href="/feed" k="news.title" />
        <ul className="divide-y divide-border border-y border-border">
          {news.map((n, i) => (
            <li key={n.id} className={cn(i >= 4 && "max-sm:hidden")}>
              <Link href="/feed" className="group flex flex-col gap-1 py-3 sm:flex-row sm:gap-4 sm:py-4">
                <span className="shrink-0 text-xs text-muted-foreground sm:w-24 sm:pt-0.5">{timeAgo(n.created_at)}</span>
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-[15px] font-semibold leading-6 group-hover:text-primary sm:text-[17px] sm:leading-7">{n.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {NEWS_KIND_LABEL[n.kind]}
                    {n.currency ? ` • ${n.currency}` : ""}
                    {n.impact === "high" ? " • 🔴 تأثير مرتفع" : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <aside className="glass-card hidden rounded-2xl bg-panel p-8 text-panel-foreground md:block lg:self-start">
        <Zap className="h-8 w-8 text-panel-accent" />
        <EditableText as="p" k="telegram.title" multiline className="mt-4 block text-2xl font-bold leading-snug" />
        <EditableText as="p" k="telegram.text" multiline className="mt-3 block text-sm leading-7 text-panel-muted" />
        {links.telegramUrl && (
          <a href={links.telegramUrl} target="_blank" rel="noopener" className={cn(buttonVariants({ size: "pill" }), "mt-6")}>
            <EditableText k="telegram.cta" />
          </a>
        )}
      </aside>
    </section>
  );

  const articlesNode = articles.length ? (
    <section className="container hidden pt-16 md:block md:pt-24">
      <SectionTitle href="/blog" k="articles.title" />
      <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <ArticleCard key={a.id} a={a} />
        ))}
      </div>
    </section>
  ) : undefined;

  const why = (
    <section className="container pt-10 md:pt-24">
      <EditableText as="h2" k="why.title" className="mb-4 block text-[22px] font-bold md:mb-8 md:text-[34px]" />
      <WhyGrid />
    </section>
  );

  const broker = (
    <section className="container hidden pt-10 md:block">
      <div className="rounded-2xl border border-border p-6 md:p-8">
        <EditableText as="p" k="broker.kicker" className="kicker block text-sm font-semibold text-primary" />
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="text-2xl font-bold">{links.brokerName}</p>
          <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={buttonVariants({ size: "pill", variant: "gold" })}>
            <EditableText k="broker.cta" />
          </a>
        </div>
        <EditableText as="p" k="broker.text" multiline className="mt-3 block max-w-3xl text-sm leading-7 text-muted-foreground" />
      </div>
    </section>
  );

  const stepsNode = (
    <>
      <section className="container hidden pt-16 md:block md:pt-24">
        <EditableText as="h2" k="steps.title" className="mb-8 block text-[28px] font-bold md:text-[34px]" />
        <Steps />
      </section>
      {/* الجوال: روابط مختصرة بدل الأقسام الطويلة */}
      <nav className="container grid grid-cols-2 gap-3 pt-8 md:hidden">
        {[
          ["/how-it-works", "كيف نعمل؟", "4 خطوات للانضمام"],
          ["/blog", "تعلّم التداول", "مقالات ودروس"],
        ].map(([href, t, sub]) => (
          <Link key={href} href={href} className="rounded-xl border border-border p-4 active:bg-secondary/60">
            <span className="flex items-center justify-between font-bold">
              {t}
              <ChevronLeft className="h-4 w-4 text-muted-foreground" />
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">{sub}</span>
          </Link>
        ))}
      </nav>
    </>
  );

  const join = (
    <section id="join" className="container scroll-mt-24 pt-10 md:pt-24">
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-border lg:grid-cols-2">
        <div className="glass-card bg-panel p-6 text-panel-foreground md:p-12">
          <BadgeCheck className="h-9 w-9 text-panel-accent" />
          <EditableText as="h2" k="join.title" className="mt-4 block text-2xl font-bold leading-tight md:mt-5 md:text-4xl" />
          <EditableText as="p" k="join.text" multiline className="mt-4 block leading-8 text-panel-muted" />
          <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={cn(buttonVariants({ size: "pill", variant: "gold" }), "mt-6 md:mt-8")}>
            <EditableText k="join.cta" />
          </a>
        </div>
        <div className="p-6 md:p-12">
          <EditableText as="h3" k="join.formTitle" className="mb-6 block text-xl font-bold" />
          <Suspense>
            <LeadForm />
          </Suspense>
        </div>
      </div>
    </section>
  );

  return (
    <div className="pb-10 md:pb-24">
      <EditableSections nodes={{ hero, market, ideas: ideasNode, news: newsNode, articles: articlesNode, why, broker, steps: stepsNode, join }} />
    </div>
  );
}
