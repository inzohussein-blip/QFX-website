/**
 * ساعات السوق (UTC): الفوركس والمعادن والنفط من الأحد 22:00 حتى الجمعة 22:00، والكريبتو دائماً.
 * يُستخدم لتوفير رصيد Twelve Data المجاني (800 طلب/يوم): لا نطلب أسعاراً لسوق مغلق.
 */
const CRYPTO = /^(BTC|ETH|SOL|XRP|LTC|BNB|DOGE|ADA)/;

export function isCryptoSymbol(symbol: string): boolean {
  return CRYPTO.test(symbol.toUpperCase());
}

export function isMarketOpen(symbol: string, now: Date = new Date()): boolean {
  if (isCryptoSymbol(symbol)) return true;
  const d = now.getUTCDay();
  const h = now.getUTCHours();
  if (d === 6) return false;
  if (d === 5 && h >= 22) return false;
  if (d === 0 && h < 22) return false;
  return true;
}
