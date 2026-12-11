import { PgDb, createSql, type Db } from "@qfx/shared/pg-db";
import { findMigrationsDir, migrate } from "@qfx/shared/pg-migrate";
import { getEnv } from "./env";

let client: Db | undefined;
let pg: PgDb | undefined;

/** قاعدة Postgres (Railway) — نفس واجهة الاستعلامات السابقة */
export function db(): Db {
  if (!client) {
    pg = new PgDb(createSql(getEnv().databaseUrl, { max: 4 }));
    client = pg;
  }
  return client;
}

/** تطبيق ملفات db/migrations عند الإقلاع (آمن مع تشغيل الموقع بالتوازي — قفل استشاري) */
export async function migrateOnBoot(): Promise<void> {
  db();
  if (!pg) return;
  const dir = findMigrationsDir();
  if (!dir) {
    console.warn("[qfx-bot] db/migrations not found — skipping migrations");
    return;
  }
  const applied = await migrate(pg.sql, dir);
  if (applied.length) console.log(`[qfx-bot] migrations applied: ${applied.join(", ")}`);
}

/** اتصال SQL الخام (للنسخ الاحتياطي) — null في الاختبارات */
export function rawSql() {
  db();
  return pg?.sql ?? null;
}

/** للاختبارات فقط: استبدال العميل بقاعدة وهمية */
export function setDbForTests(fake: unknown) {
  client = fake as Db;
}
