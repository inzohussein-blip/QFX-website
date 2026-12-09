import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { Calculators } from "@/components/tools/calculators";
import { INDICATORS } from "@/config/indicators";
import { breadcrumbLd, faqLd, JsonLd } from "@/lib/jsonld";
import { getMarkets } from "@/lib/market-data";
import { pageMeta } from "@/lib/seo";

// صفحة ثابتة تُحدَّث كل ساعة (الأسعار للتعبئة فقط)؛ الحساب كله في المتصفح
export const revalidate = 3600;

export const metadata: Metadata = pageMeta({
  title: "حاسبات التداول — حجم الصفقة وقيمة النقطة والهامش والربح",
  description: "حاسبة حجم اللوت حسب نسبة المخاطرة، قيمة النقطة للذهب والعملات، الهامش المطلوب حسب الرافعة، وحاسبة الربح والخسارة — مجانية وبالعربي.",
  path: "/tools",
  keywords: ["حاسبة اللوت", "حاسبة حجم الصفقة", "قيمة النقطة الذهب", "حاسبة الهامش", "حاسبة الربح فوركس"],
});

const FAQS = [
  { q: "كيف أحسب حجم اللوت المناسب؟", a: "اقسم المبلغ الذي تقبل خسارته (رصيدك × نسبة المخاطرة) على (عدد نقاط وقف الخسارة × قيمة النقطة للوت الواحد). الحاسبة تفعل ذلك تلقائياً." },
  { q: "كم قيمة النقطة في الذهب؟", a: "لدى أغلب الوسطاء: عقد الذهب 100 أونصة والنقطة 0.1، فقيمة النقطة 10 دولارات للوت الكامل ودولار واحد لـ 0.1 لوت." },
  { q: "ما علاقة الرافعة بالهامش؟", a: "الهامش = القيمة الاسمية للصفقة ÷ الرافعة. رافعة أعلى تعني هامشاً أقل لنفس الصفقة، لكنها لا تغيّر قيمة الربح أو الخسارة لكل نقطة." },
];

export default async function ToolsPage() {
  const { series } = await getMarkets();
  const markets = series.map((x) => ({ symbol: x.meta.symbol, name: x.meta.name, price: Number(x.last.toFixed(x.meta.digits)), digits: x.meta.digits }));
  return (
    <div className="container space-y-12 py-8 md:py-12">
      <JsonLd data={[breadcrumbLd([["الرئيسية", "/"], ["أدوات التداول", "/tools"]]), faqLd(FAQS)]} />
      <PageTitle title="أدوات التداول" text="احسب حجم صفقتك ومخاطرتك قبل الدخول — أهم عادة يتقنها المتداول المحترف." />
      <Calculators markets={markets} />

      <section>
        <h2 className="mb-1 text-xl font-bold">أدلة البيانات الاقتصادية</h2>
        <p className="mb-5 text-sm text-muted-foreground">ماذا تقيس أهم الأخبار، متى تصدر، وكيف تحرك الدولار والذهب.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INDICATORS.map((i) => (
            <Link key={i.slug} href={`/indicators/${i.slug}`} className="group rounded-xl border border-border p-4 transition-colors hover:border-primary">
              <div className="flex items-center justify-between">
                <span className="num rounded bg-secondary px-2 py-0.5 text-xs font-bold">{i.code}</span>
                <ChevronLeft className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
              </div>
              <p className="mt-3 font-semibold leading-6 group-hover:text-primary">{i.name.ar}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i.frequency.ar} · {i.agency.ar}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="max-w-3xl">
        <h2 className="mb-4 text-xl font-bold">أسئلة شائعة</h2>
        <div className="divide-y divide-border">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="cursor-pointer list-none font-semibold">{f.q}</summary>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
