import "server-only";
import { headers } from "next/headers";

/**
 * حد طلبات بسيط في الذاكرة (بلا Redis ولا خدمة مدفوعة).
 * على Railway (خادم واحد) دقيق تماماً؛ على Vercel يعمل لكل نسخة دالة — كافٍ لصد الإغراق
 * من مصدر واحد، ومعه حقل المصيدة ووقت التعبئة الأدنى في النماذج.
 */
const buckets = new Map<string, { n: number; reset: number }>();

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

export function hit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  b.n++;
  return b.n <= limit;
}

/** true = مسموح */
export async function allow(action: string, limit: number, windowMs: number): Promise<boolean> {
  return hit(`${action}:${await clientIp()}`, limit, windowMs);
}
