import type { Signal } from "@qfx/shared";

/**
 * سجل أداء خدمة النسخ: نمو الحساب بالنسبة المئوية من صفقات حساب MT5 الرئيسي.
 * كل ربح محقق يُقسم على رصيد الحساب قبله ثم تُضرب العوائد (نمو مركّب)،
 * فلا تؤثر الإيداعات والسحوبات على النتيجة (مثل طريقة Myfxbook). لا يُكشف الرصيد نفسه.
 */
export interface CopyGrowth {
  trades: number;
  growth: number; // %
  maxDrawdown: number; // % من القمة
  curve: { date: string; value: number }[]; // النمو التراكمي % لكل يوم
  monthly: { month: string; growth: number; trades: number }[];
  profitableMonths: number;
  avgMonthly: number | null;
  first: string | null;
  last: string | null;
}

interface Realized {
  at: string;
  profit: number;
  bal: number | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function computeCopyGrowth(signals: Pick<Signal, "meta">[]): CopyGrowth {
  const entries = signals
    .flatMap((s) => ((s.meta as { realized?: Realized[] } | null | undefined)?.realized ?? []))
    .filter((e) => Number.isFinite(e.profit) && Number(e.bal) > 0 && typeof e.at === "string")
    .sort((a, b) => a.at.localeCompare(b.at));

  let index = 1;
  let peak = 1;
  let dd = 0;
  const byDay = new Map<string, number>();
  const months = new Map<string, { idx: number; trades: number }>();
  for (const e of entries) {
    // لا نسمح بعائد أقل من -100% (بيانات رصيد خاطئة)
    const r = Math.max(-0.99, e.profit / (e.bal as number));
    index *= 1 + r;
    peak = Math.max(peak, index);
    dd = Math.max(dd, (peak - index) / peak);
    byDay.set(e.at.slice(0, 10), (index - 1) * 100);
    const m = months.get(e.at.slice(0, 7)) ?? { idx: 1, trades: 0 };
    m.idx *= 1 + r;
    m.trades++;
    months.set(e.at.slice(0, 7), m);
  }
  const monthly = [...months].map(([month, m]) => ({ month, growth: r2((m.idx - 1) * 100), trades: m.trades })).reverse();
  return {
    trades: entries.length,
    growth: r2((index - 1) * 100),
    maxDrawdown: r2(dd * 100),
    curve: [...byDay].map(([date, value]) => ({ date, value: r2(value) })),
    monthly,
    profitableMonths: monthly.filter((m) => m.growth > 0).length,
    avgMonthly: monthly.length ? r2(monthly.reduce((a, m) => a + m.growth, 0) / monthly.length) : null,
    first: entries[0]?.at ?? null,
    last: entries.at(-1)?.at ?? null,
  };
}

/** بيانات توضيحية للمعاينة بدون قاعدة: رصيد 10,000 وربح دولار لكل نقطة */
export function demoCopyTrades(history: Signal[]): Signal[] {
  let bal = 10_000;
  return history
    .filter((s) => s.result_pips !== null && s.closed_at)
    .sort((a, b) => String(a.closed_at).localeCompare(String(b.closed_at)))
    .map((s) => {
      const profit = Number(s.result_pips) * 1;
      const realized = [{ at: s.closed_at as string, profit, bal }];
      bal += profit;
      return { ...s, source: "mt5", meta: { realized } } as Signal;
    });
}
