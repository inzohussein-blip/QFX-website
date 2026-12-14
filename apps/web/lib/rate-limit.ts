import "server-only";
import { headers } from "next/headers";
import { realClientIp } from "./client-ip";
import { rawSql } from "./db";

/**
 * حد طلبات بسيط في الذاكرة (بلا Redis ولا خدمة مدفوعة).
 * على Railway (خادم واحد) دقيق تماماً؛ على Vercel يعمل لكل نسخة دالة — كافٍ لصد الإغراق
 * من مصدر واحد، ومعه حقل المصيدة ووقت التعبئة الأدنى في النماذج.
 */
const buckets = new Map<string, { n: number; reset: number }>();

export async function clientIp(): Promise<string> {
  const h = await headers();
  return realClientIp(h) ?? "unknown";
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

/**
 * حد مشترك محفوظ في Postgres (للدخول والاسترداد): لا يتصفّر مع إعادة النشر.
 * بدون قاعدة (المعاينة) أو عند خطأ القاعدة يرجع لحد الذاكرة.
 */
export async function hitShared(key: string, limit: number, windowMs: number): Promise<boolean> {
  if (!hit(key, limit, windowMs)) return false;
  const sql = rawSql();
  if (!sql) return true;
  try {
    const rows = await sql.unsafe(
      `insert into rate_hits (key, n, reset_at) values ($1, 1, now() + ($2::int * interval '1 millisecond'))
       on conflict (key) do update set
         n = case when rate_hits.reset_at < now() then 1 else rate_hits.n + 1 end,
         reset_at = case when rate_hits.reset_at < now() then excluded.reset_at else rate_hits.reset_at end
       returning n`,
      [key.slice(0, 200), windowMs],
    );
    return Number(rows[0]?.n ?? 1) <= limit;
  } catch {
    return true;
  }
}

/** true = مسموح (حسب عنوان IP، محفوظ في القاعدة) */
export async function allowShared(action: string, limit: number, windowMs: number): Promise<boolean> {
  return hitShared(`${action}:${await clientIp()}`, limit, windowMs);
}
