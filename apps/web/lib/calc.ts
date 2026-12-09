/**
 * حاسبات التداول (تعمل في المتصفح بالكامل — صفر استدعاءات للخادم).
 * المواصفات قياسية شائعة لدى الوسطاء؛ قد تختلف قليلاً عند وسيطك فراجع مواصفات العقد لديه.
 */
export interface Spec {
  contract: number; // حجم العقد للوت الواحد
  pip: number; // قيمة النقطة (pip) بالسعر
  base: string;
  quote: string;
  unit: string;
}

export function specOf(symbol: string): Spec {
  const s = symbol.toUpperCase();
  if (s === "XAUUSD") return { contract: 100, pip: 0.1, base: "XAU", quote: "USD", unit: "أونصة" };
  if (s === "XAGUSD") return { contract: 5000, pip: 0.01, base: "XAG", quote: "USD", unit: "أونصة" };
  if (s === "WTI" || s === "USOIL" || s === "UKOIL") return { contract: 1000, pip: 0.01, base: "OIL", quote: "USD", unit: "برميل" };
  if (s === "BTCUSD" || s === "ETHUSD") return { contract: 1, pip: 1, base: s.slice(0, 3), quote: "USD", unit: "عملة" };
  const base = s.slice(0, 3);
  const quote = s.slice(3, 6);
  return { contract: 100_000, pip: quote === "JPY" ? 0.01 : 0.0001, base, quote, unit: "وحدة" };
}

/** قيمة النقطة بالدولار للوت المعطى */
export function pipValueUsd(symbol: string, lots: number, price: number): number {
  const sp = specOf(symbol);
  const inQuote = sp.pip * sp.contract * lots;
  if (sp.quote === "USD") return inQuote;
  if (sp.base === "USD") return price > 0 ? inQuote / price : 0;
  return inQuote; // أزواج تقاطعية: تقريب (غير مدرجة حالياً)
}

/** الهامش المطلوب بالدولار */
export function marginUsd(symbol: string, lots: number, price: number, leverage: number): number {
  const sp = specOf(symbol);
  const units = sp.contract * lots;
  const notional = sp.base === "USD" ? units : units * price;
  return leverage > 0 ? notional / leverage : 0;
}

/** حجم الصفقة المناسب: المخاطرة بالدولار ÷ (نقاط الوقف × قيمة النقطة للوت الواحد) */
export function positionSize(symbol: string, balance: number, riskPct: number, stopPips: number, price: number) {
  const riskUsd = (balance * riskPct) / 100;
  const perLot = pipValueUsd(symbol, 1, price);
  const lots = stopPips > 0 && perLot > 0 ? riskUsd / (stopPips * perLot) : 0;
  return { riskUsd, lots: Math.floor(lots * 100) / 100, perLot };
}

/** الربح/الخسارة بالدولار والنقاط */
export function profitLoss(symbol: string, dir: "buy" | "sell", lots: number, entry: number, exit: number) {
  const sp = specOf(symbol);
  const diff = (exit - entry) * (dir === "buy" ? 1 : -1);
  const pips = diff / sp.pip;
  const usd = pips * pipValueUsd(symbol, lots, exit);
  return { pips, usd };
}
