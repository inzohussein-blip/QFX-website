import { fetchCandles, fetchPrices, parseTwelveData } from "@qfx/shared/prices";
import { getEnv } from "../env";
import { fetchWithTimeout } from "./fetch";

// الأسعار والشموع: مصادر مجانية بلا مفاتيح أولاً (Yahoo Finance / Binance / gold-api.com، نفس مصادر الموقع)،
// ثم Twelve Data كاحتياطي إذا ضُبط TWELVEDATA_API_KEY.

/** XAUUSD → XAU/USD لـ Twelve Data */
export const providerSymbol = (s: string) => (/^[A-Z]{6}$/.test(s) ? `${s.slice(0, 3)}/${s.slice(3)}` : s);

export type Bar = [number, number, number, number, number];

async function twelveDataPrices(symbols: string[], key: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const url = `https://api.twelvedata.com/price?symbol=${encodeURIComponent(symbols.map(providerSymbol).join(","))}&apikey=${key}`;
  const res = await fetchWithTimeout(url);
  const json = (await res.json()) as Record<string, { price?: string } | string | undefined> & { status?: string; message?: string; price?: string };
  if (json.status === "error") throw new Error(json.message ?? "Twelve Data error");
  if (symbols.length === 1) {
    const p = Number(json.price);
    if (Number.isFinite(p)) out.set(symbols[0], p);
    return out;
  }
  for (const sym of symbols) {
    const p = Number((json[providerSymbol(sym)] as { price?: string } | undefined)?.price);
    if (Number.isFinite(p)) out.set(sym, p);
  }
  return out;
}

/** آخر سعر لكل رمز: خريطة الرمز ← السعر (الرموز التي تعذّر سعرها تغيب عن الخريطة) */
export async function getPrices(symbols: string[]): Promise<Map<string, number>> {
  const unique = [...new Set(symbols)];
  if (!unique.length) return new Map();
  const out = await fetchPrices(unique).catch(() => new Map<string, number>());
  const missing = unique.filter((s) => !out.has(s));
  const key = getEnv().twelveDataKey;
  if (missing.length && key) {
    for (const [s, p] of await twelveDataPrices(missing, key).catch(() => new Map<string, number>())) out.set(s, p);
  }
  if (!out.size) throw new Error("تعذّر جلب الأسعار من كل المصادر");
  return out;
}

/** شموع تاريخية (UTC)، من الأقدم للأحدث: [وقت بالثواني، فتح، أعلى، أدنى، إغلاق] */
export async function getCandles(symbol: string, interval: "15min" | "1h" | "4h", count = 300): Promise<Bar[]> {
  let freeError: unknown;
  try {
    const candles = await fetchCandles(symbol, interval, count);
    return candles.map((c) => [c.time, c.open, c.high, c.low, c.close] as Bar);
  } catch (e) {
    freeError = e;
  }
  const key = getEnv().twelveDataKey;
  if (!key) throw freeError instanceof Error ? freeError : new Error(String(freeError));
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(providerSymbol(symbol))}&interval=${interval}&outputsize=${count}&timezone=UTC&apikey=${key}`;
  const res = await fetchWithTimeout(url, {}, 20_000);
  const candles = parseTwelveData(await res.json());
  if (!candles.length) throw new Error(`Twelve Data ${res.status}: no data for ${symbol}`);
  return candles.map((c) => [c.time, c.open, c.high, c.low, c.close] as Bar);
}
