import { gunzipSync, gzipSync } from "node:zlib";
import { privateBucket as bucket } from "@qfx/shared/storage";
import type { Sql } from "@qfx/shared/pg-db";
import { rawSql } from "../db";

/**
 * نسخة احتياطية يومية كاملة لقاعدة البيانات إلى Railway Bucket (بديل ميزة Backups في خطة Pro):
 * كل الجداول بصيغة JSON مضغوطة في backups/db/<التاريخ>.json.gz، ونحتفظ بآخر KEEP نسخة.
 * الاسترجاع: npm run restore-backup -w @qfx/bot -- <المفتاح> (انظر scripts/restore-backup.ts)
 */
export const BACKUP_PREFIX = "backups/db/";
export const KEEP = 14;
/** جداول لا تُنسخ: سجل الترحيلات يعيد إنشاءه الإقلاع، وقفل المهام مؤقت */
const SKIP = new Set(["schema_migrations"]);

export interface DbDump {
  app: "qfx-db";
  version: 1;
  created_at: string;
  tables: Record<string, unknown[]>;
}

export async function dumpDatabase(sql: Sql | null = rawSql()): Promise<DbDump> {
  if (!sql) throw new Error("لا يوجد اتصال بقاعدة البيانات");
  const names = (await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`)
    .map((r) => String(r.table_name))
    .filter((n) => !SKIP.has(n));
  const tables: Record<string, unknown[]> = {};
  for (const name of names) {
    // row_to_json يحفظ الأنواع كما هي (نصوص ISO للتواريخ، مصفوفات، JSON)
    const rows = await sql.unsafe(`select row_to_json(t)::text as j from "${name.replace(/"/g, '""')}" t`);
    tables[name] = rows.map((r) => JSON.parse(String(r.j)));
  }
  return { app: "qfx-db", version: 1, created_at: new Date().toISOString(), tables };
}

export const encodeDump = (d: DbDump) => gzipSync(Buffer.from(JSON.stringify(d)), { level: 9 });
export const decodeDump = (buf: Uint8Array): DbDump => {
  const d = JSON.parse(gunzipSync(buf).toString("utf8")) as DbDump;
  if (d?.app !== "qfx-db" || !d.tables) throw new Error("ليس ملف نسخة QFX");
  return d;
};

/** يُستدعى من المجدول مرة يومياً */
export async function runDbBackup(now = new Date()) {
  const b = bucket();
  if (!b) return { skipped: "no bucket (S3_* not set)" };
  const dump = await dumpDatabase();
  const body = encodeDump(dump);
  const key = `${BACKUP_PREFIX}${now.toISOString().slice(0, 10)}.json.gz`;
  await b.put(key, body, "application/gzip");
  // حذف الأقدم من KEEP
  const all = (await b.list(BACKUP_PREFIX, 1000)).filter((f) => f.key.endsWith(".json.gz"));
  const old = all.slice(KEEP);
  for (const f of old) await b.remove(f.key);
  const rows = Object.values(dump.tables).reduce((n, t) => n + t.length, 0);
  return { key, kb: Math.round(body.length / 1024), tables: Object.keys(dump.tables).length, rows, removed: old.length };
}
