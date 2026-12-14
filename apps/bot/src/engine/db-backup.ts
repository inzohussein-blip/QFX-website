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
  /** آخر قيمة لكل تسلسل (مثل client_no الذي يولّد أرقام العملاء QFX-…). النسخ القديمة بدونه. */
  sequences?: Record<string, number>;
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
  const sequences: Record<string, number> = {};
  for (const r of await sql`select sequencename as name, coalesce(last_value, 0)::text as v from pg_sequences where schemaname = 'public'`) {
    sequences[String(r.name)] = Number(r.v);
  }
  return { app: "qfx-db", version: 1, created_at: new Date().toISOString(), tables, sequences };
}

export const encodeDump = (d: DbDump) => gzipSync(Buffer.from(JSON.stringify(d)), { level: 9 });
export const decodeDump = (buf: Uint8Array): DbDump => {
  const d = JSON.parse(gunzipSync(buf).toString("utf8")) as DbDump;
  if (d?.app !== "qfx-db" || !d.tables) throw new Error("ليس ملف نسخة QFX");
  return d;
};

/**
 * يستبدل محتوى جداول النسخة في القاعدة المعطاة (معاملة واحدة: إما كل شيء أو لا شيء).
 * الهيكل يجب أن يكون مطبّقاً قبلها (migrate). يُستخدم في سكربت الاسترجاع واختبار الاسترجاع.
 */
export async function restoreDump(sql: Sql, dump: DbDump): Promise<number> {
  const names = Object.keys(dump.tables);
  if (!names.length) return 0;
  const q = (n: string) => `"${n.replace(/"/g, '""')}"`;
  let rows = 0;
  await sql.begin(async (tx) => {
    // تعطيل المفاتيح الأجنبية والمشغّلات مؤقتاً حتى لا يهم ترتيب الجداول
    await tx.unsafe("set local session_replication_role = replica");
    await tx.unsafe(`truncate ${names.map(q).join(", ")} cascade`);
    for (const n of names) {
      const list = dump.tables[n]!;
      for (let i = 0; i < list.length; i += 500) {
        await tx.unsafe(`insert into ${q(n)} select * from json_populate_recordset(null::${q(n)}, $1::text::json)`, [JSON.stringify(list.slice(i, i + 500))]);
      }
      rows += list.length;
    }
    // تسلسلات المعرّفات تبدأ بعد أكبر قيمة مسترجعة، حتى لا يصطدم أول إدخال جديد بصف موجود
    const seqs = await tx`
      select c.relname as tbl, a.attname as col, pg_get_serial_sequence(quote_ident(c.relname), a.attname) as seq
      from pg_class c join pg_attribute a on a.attrelid = c.oid join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
        and pg_get_serial_sequence(quote_ident(c.relname), a.attname) is not null`;
    for (const r of seqs) {
      if (!names.includes(String(r.tbl))) continue;
      await tx.unsafe(`select setval($1, coalesce((select max(${q(String(r.col))}) from ${q(String(r.tbl))}), 0) + 1, false)`, [String(r.seq)]);
    }
    // التسلسلات المستقلة كما كانت وقت النسخة (لا ننزل تحت القيمة الحالية أبداً)
    for (const [name, value] of Object.entries(dump.sequences ?? {})) {
      if (value > 0) await tx.unsafe(`select setval($1, greatest($2::bigint, (select last_value from ${q(name)})))`, [name, value]);
    }
    // نسخ قديمة بدون sequences: رقم العميل التالي بعد أكبر رقم مسترجع
    if (!dump.sequences && names.includes("leads")) {
      await tx.unsafe(`select setval('client_no', greatest((select last_value from client_no), coalesce((select max(substring(public_id from '^QFX-(\\d+)$')::bigint) from leads), 0)))`);
    }
  });
  return rows;
}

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
