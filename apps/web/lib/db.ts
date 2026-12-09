import "server-only";
import { PgDb, createSql, type Db } from "@qfx/shared/pg-db";

/**
 * قاعدة البيانات (Postgres على Railway).
 * بدون DATABASE_URL يعمل الموقع ببيانات تجريبية للمعاينة — إلا إذا QFX_REQUIRE_DB=1 (الإنتاج)
 * فيفشل بوضوح بدل عرض بيانات وهمية للزوار.
 */
const url = process.env.DATABASE_URL?.trim() ?? "";
export const requireDb = process.env.QFX_REQUIRE_DB === "1";
/**
 * وضع الإنتاج (ليس معاينة). صحيح أيضاً أثناء بناء Docker بدون قاعدة (QFX_REQUIRE_DB=1):
 * تُبنى الصفحات فارغة بدل بيانات وهمية، ثم تُحدَّث تلقائياً عند الإقلاع (instrumentation).
 */
export const isDbConfigured = Boolean(url) || requireDb;

const g = globalThis as unknown as { __qfxPg?: PgDb };

export function getDb(): Db | null {
  if (!url) {
    if (requireDb && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_URL is required (QFX_REQUIRE_DB=1)");
    return null;
  }
  // اتصال واحد مشترك لكل العملية (حتى مع إعادة التحميل في التطوير) — 5 اتصالات تكفي لخدمة صغيرة
  g.__qfxPg ??= new PgDb(createSql(url, { max: Number(process.env.DB_POOL_MAX ?? 5) }));
  return g.__qfxPg;
}

/** الوصول لـ SQL الخام (للترحيلات والاستعلامات الخاصة) */
export function rawSql() {
  const db = getDb() as PgDb | null;
  return db?.sql ?? null;
}

export type { Db };
