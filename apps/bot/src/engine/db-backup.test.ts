// تمرين استرجاع النسخة الاحتياطية: يعمل فقط إذا ضُبط TEST_DATABASE_URL (Postgres للاختبار).
// ينشئ قاعدتين مؤقتتين: يملأ الأولى، يأخذ نسخة بنفس كود النسخ اليومي، يسترجعها في الثانية، ويقارن.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createSql, type Sql } from "@qfx/shared/pg-db";
import { findMigrationsDir, migrate } from "@qfx/shared/pg-migrate";
import { decodeDump, dumpDatabase, encodeDump, restoreDump } from "./db-backup";

const url = process.env.TEST_DATABASE_URL;
const suffix = `${process.pid}_${Date.now()}`;
const names = { src: `qfx_drill_src_${suffix}`, dst: `qfx_drill_dst_${suffix}` };
let admin: Sql | null = null;
let src: Sql | null = null;
let dst: Sql | null = null;

const urlFor = (db: string) => {
  const u = new URL(url!);
  u.pathname = `/${db}`;
  return u.toString();
};

before(async () => {
  if (!url) return;
  admin = createSql(url, { max: 1 });
  for (const n of Object.values(names)) await admin.unsafe(`create database "${n}"`);
  src = createSql(urlFor(names.src), { max: 1 });
  dst = createSql(urlFor(names.dst), { max: 1 });
  const dir = findMigrationsDir();
  await migrate(src, dir);
  await migrate(dst, dir);
});

after(async () => {
  await src?.end();
  await dst?.end();
  if (admin) {
    for (const n of Object.values(names)) await admin.unsafe(`drop database if exists "${n}"`);
    await admin.end();
  }
});

const counts = async (sql: Sql) => {
  const tables = (await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> 'schema_migrations' order by 1`).map((r) => String(r.table_name));
  const out: Record<string, number> = {};
  for (const t of tables) out[t] = Number((await sql.unsafe(`select count(*)::int as n from "${t}"`))[0]!.n);
  return out;
};

test("backup restore drill: dump → gzip → restore into an empty database", { skip: !url }, async () => {
  await src!`insert into leads (full_name, phone, topics) values ('عميل تجربة', '+9647700000001', ${["gold"]})`;
  await src!`insert into leads (full_name, phone, topics) values ('عميل ثاني', '+9647700000002', ${["forex", "gold"]})`;
  await src!`insert into settings (key, value) values ('drill.test', ${src!.json({ a: 1, list: [1, 2] })})`;
  await src!`insert into posts (body, kind, status, categories, results) values ('خبر', 'news', 'published', ${["gold"]}, ${src!.json([{ ok: true }])})`;

  // نفس مسار النسخة اليومية: تفريغ ثم ضغط ثم فك
  const file = encodeDump(await dumpDatabase(src));
  const dump = decodeDump(file);
  assert.equal(dump.tables.schema_migrations, undefined);

  const restored = await restoreDump(dst!, dump);
  assert.ok(restored >= 4);
  assert.deepEqual(await counts(dst!), await counts(src!));

  const leads = await dst!`select full_name, phone, topics, public_id from leads order by phone`;
  assert.deepEqual(leads.map((l) => [l.full_name, l.topics]), [["عميل تجربة", ["gold"]], ["عميل ثاني", ["forex", "gold"]]]);
  assert.deepEqual((await dst!`select value from settings where key = 'drill.test'`)[0]!.value, { a: 1, list: [1, 2] });

  // بعد الاسترجاع تعمل الإدخالات الجديدة بدون تصادم معرّفات
  const [fresh] = await dst!`insert into leads (full_name, phone) values ('بعد الاسترجاع', '+9647700000003') returning public_id`;
  assert.match(String(fresh!.public_id), /^QFX-\d+$/);
  assert.ok(!leads.some((l) => l.public_id === fresh!.public_id));

  // نسخة قديمة (قبل حفظ التسلسلات) تُسترجع أيضاً بدون تصادم أرقام العملاء
  const legacy = { ...dump, sequences: undefined };
  await dst!.unsafe("select setval('client_no', 10001, false)");
  await restoreDump(dst!, legacy);
  const [next] = await dst!`insert into leads (full_name, phone) values ('بعد نسخة قديمة', '+9647700000004') returning public_id`;
  assert.ok(!leads.some((l) => l.public_id === next!.public_id));

  // استرجاع ثانٍ فوق البيانات يستبدلها بالكامل (لا تكرار)
  await restoreDump(dst!, dump);
  assert.deepEqual(await counts(dst!), await counts(src!));
});
