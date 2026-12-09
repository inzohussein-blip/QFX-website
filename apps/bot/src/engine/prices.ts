import { isMarketOpen } from "@qfx/shared";
import { getEnv } from "../env";
import { fetchWithTimeout } from "./fetch";

/** XAUUSD → XAU/USD لـ Twelve Data */
export const providerSymbol = (s: string) => (/^[A-Z]{6}$/.test(s) ? `${s.slice(0, 3)}/${s.slice(3)}` : s);

/**
 * ذاكرة أسعار قصيرة (60 ثانية) مشتركة بين مهام الدورة الواحدة: تنبيهات المدير وتنبيهات الأعضاء
 * ومتابعة بوتات التحليل تطلب نفس الرمز مرة واحدة فقط (رصيد Twelve Data المجاني 800 طلب/يوم).
 */
const PRICE_TTL_MS = 60_000;
const priceCache = new Map<string, { price: number; at: number }>();

export function clearPriceCache() {
  priceCache.clear();
}

/** أسعار لحظية من Twelve Data. يرجع خريطة الرمز ← السعر — الأسواق المغلقة تُستبعد بلا طلب */
export async function getPrices(symbols: string[], now: Date = new Date()): Promise<Map<string, number>> {
  const key = getEnv().twelveDataKey;
  const out = new Map<string, number>();
  const wanted = [...new Set(symbols)].filter((s) => isMarketOpen(s, now));
  const unique: string[] = [];
  for (const sym of wanted) {
    const hit = priceCache.get(sym);
    if (hit && now.getTime() - hit.at < PRICE_TTL_MS) out.set(sym, hit.price);
    else unique.push(sym);
  }
  if (!unique.length) return out;
  if (!key) throw new Error("أضف TWELVEDATA_API_KEY لتفعيل الأسعار");
  const url = `https://api.twelvedata.com/price?symbol=${encodeURIComponent(unique.map(providerSymbol).join(","))}&apikey=${key}`;
  const res = await fetchWithTimeout(url);
  const json = (await res.json()) as Record<string, any>;
  if (json.status === "error") throw new Error(json.message ?? "Twelve Data error");
  const put = (sym: string, p: number) => {
    if (!Number.isFinite(p)) return;
    out.set(sym, p);
    priceCache.set(sym, { price: p, at: now.getTime() });
  };
  if (unique.length === 1) {
    put(unique[0], Number(json.price));
    return out;
  }
  for (const sym of unique) put(sym, Number(json[providerSymbol(sym)]?.price));
  return out;
}

/** شموع تاريخية من Twelve Data (UTC)، من الأقدم للأحدث: [وقت بالثواني، فتح، أعلى، أدنى، إغلاق] */
export async function getCandles(symbol: string, interval: "15min" | "1h" | "4h", count = 300): Promise<[number, number, number, number, number][]> {
  const key = getEnv().twelveDataKey;
  if (!key) throw new Error("أضف TWELVEDATA_API_KEY لتشغيل بوتات التحليل");
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(providerSymbol(symbol))}&interval=${interval}&outputsize=${count}&timezone=UTC&apikey=${key}`;
  const res = await fetchWithTimeout(url, {}, 20_000);
  const json = (await res.json()) as { status?: string; message?: string; values?: Record<string, string>[] };
  if (json.status !== "ok" || !json.values) throw new Error(json.message ?? `Twelve Data ${res.status}`);
  return json.values
    .map((v) => [Math.floor(Date.parse(`${v.datetime.replace(" ", "T")}Z`) / 1000), Number(v.open), Number(v.high), Number(v.low), Number(v.close)] as [number, number, number, number, number])
    .filter((b) => b.every(Number.isFinite))
    .sort((a, b) => a[0] - b[0]);
}
