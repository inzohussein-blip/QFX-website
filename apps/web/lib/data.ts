import "server-only";
import { CLOSED_STATUSES, type NewsItem, type Signal, type SignalStats } from "@qfx/shared";
import { demoNews, demoSignals } from "./demo-data";
import { unstable_cache } from "next/cache";
import { TAGS } from "./cache-tags";
import { getDb, isDbConfigured } from "./db";

export interface DataResult<T> {
  data: T;
  demo: boolean;
}

async function _getSignals(limit = 50): Promise<DataResult<Signal[]>> {
  const sb = getDb();
  if (!sb) return isDbConfigured ? { data: [], demo: false } : { data: demoSignals, demo: true };
  // التوصيات المجانية فقط — المدفوعة لا تظهر في الصفحات العامة ولا في الكاش المشترك العام
  const { data, error } = await sb.from("signals").select("*").eq("access", "free").order("created_at", { ascending: false }).limit(limit);
  if (error) {
    console.error("[data] signals", error.message);
    return { data: [], demo: false };
  }
  return { data: (data ?? []) as Signal[], demo: false };
}

export function computeStats(signals: Signal[]): SignalStats {
  const valid = signals.filter((s) => s.status !== "cancelled");
  const isWin = (s: Signal) => s.status === "tp_hit" || (s.status === "closed" && Number(s.result_pips) > 0);
  const isLoss = (s: Signal) => s.status === "sl_hit" || (s.status === "closed" && Number(s.result_pips) < 0);
  const wins = valid.filter(isWin).length;
  const losses = valid.filter(isLoss).length;
  return {
    total: valid.length,
    open: valid.filter((s) => !CLOSED_STATUSES.includes(s.status)).length,
    closed: valid.filter((s) => CLOSED_STATUSES.includes(s.status)).length,
    wins,
    losses,
    win_rate: wins + losses ? Math.round((wins / (wins + losses)) * 1000) / 10 : null,
    total_pips: Math.round(valid.reduce((sum, s) => sum + Number(s.result_pips ?? 0), 0) * 10) / 10,
  };
}

async function _getSignalStats(): Promise<DataResult<SignalStats>> {
  const sb = getDb();
  if (!sb) return { data: computeStats(isDbConfigured ? [] : demoSignals), demo: !isDbConfigured };
  const { data, error } = await sb.from("signal_stats").select("*").single();
  if (error || !data) {
    console.error("[data] stats", error?.message);
    return { data: computeStats([]), demo: false };
  }
  return {
    data: {
      ...(data as SignalStats),
      win_rate: data.win_rate === null ? null : Number(data.win_rate),
      total_pips: Number(data.total_pips),
    },
    demo: false,
  };
}

async function _getNews(limit = 50): Promise<DataResult<NewsItem[]>> {
  const sb = getDb();
  if (!sb) return isDbConfigured ? { data: [], demo: false } : { data: demoNews, demo: true };
  const { data, error } = await sb.from("news").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) {
    console.error("[data] news", error.message);
    return { data: [], demo: false };
  }
  return { data: (data ?? []) as NewsItem[], demo: false };
}

async function _getPaidSignals(limit = 50): Promise<Signal[]> {
  const sb = getDb();
  if (!sb) return [];
  const { data } = await sb.from("signals").select("*").eq("access", "paid").order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as Signal[];
}

/* كاش مشترك (5 دقائق كحد أقصى، ويُحدَّث فوراً عند النشر عبر revalidateTag) */
export const getSignals = unstable_cache(_getSignals, ["signals"], { tags: [TAGS.signals], revalidate: 900 });
export const getSignalStats = unstable_cache(_getSignalStats, ["signal-stats"], { tags: [TAGS.signals], revalidate: 900 });
export const getNews = unstable_cache(_getNews, ["news"], { tags: [TAGS.news], revalidate: 900 });
/** التوصيات المدفوعة — تُقرأ فقط بعد التحقق من خطة العميل (app/api/signals/paid) */
export const getPaidSignals = unstable_cache(_getPaidSignals, ["paid-signals"], { tags: [TAGS.signals], revalidate: 900 });
