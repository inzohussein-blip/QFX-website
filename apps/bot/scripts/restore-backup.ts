/**
 * استرجاع نسخة قاعدة البيانات اليومية من Railway Bucket.
 *
 *   npm run restore-backup -w @qfx/bot                 ← يعرض النسخ المتاحة
 *   npm run restore-backup -w @qfx/bot -- <key> --yes  ← يمسح الجداول ويستبدلها بمحتوى النسخة
 *   npm run restore-backup -w @qfx/bot -- ./file.json.gz --yes  ← من ملف منزّل
 *
 * يحتاج DATABASE_URL (و S3_* للنسخ المخزنة في الـBucket). الأفضل الاسترجاع في قاعدة جديدة أولاً للتأكد.
 */
import { readFileSync } from "node:fs";
import { privateBucket as bucket } from "@qfx/shared/storage";
import { BACKUP_PREFIX, decodeDump, restoreDump } from "../src/engine/db-backup";
import { createSql } from "@qfx/shared/pg-db";
import { findMigrationsDir, migrate } from "@qfx/shared/pg-migrate";

async function main() {
  const [src, flag] = process.argv.slice(2);
  const b = bucket();
  if (!src) {
    if (!b) throw new Error("S3_* غير مضبوطة");
    const list = await b.list(BACKUP_PREFIX, 100);
    console.log(list.length ? list.map((f) => `${f.key}  ${Math.round(f.size / 1024)}KB  ${f.modified}`).join("\n") : "لا توجد نسخ بعد");
    return;
  }
  let buf: Uint8Array;
  if (src.startsWith(BACKUP_PREFIX)) {
    if (!b) throw new Error("S3_* غير مضبوطة");
    const res = await fetch(await b.presign(src, "GET", 300));
    if (!res.ok) throw new Error(`تعذّر تنزيل ${src}: ${res.status}`);
    buf = new Uint8Array(await res.arrayBuffer());
  } else buf = readFileSync(src);
  const dump = decodeDump(buf);
  const counts = Object.entries(dump.tables).map(([t, r]) => `${t}: ${r.length}`).join("، ");
  console.log(`النسخة: ${dump.created_at}\n${counts}`);
  if (flag !== "--yes") {
    console.log("\nللتنفيذ أضف --yes (سيُمسح محتوى هذه الجداول ويُستبدل).");
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL غير مضبوط");
  const sql = createSql(process.env.DATABASE_URL, { max: 1 });
  const dir = findMigrationsDir();
  if (dir) await migrate(sql, dir); // نفس هيكل الجداول قبل الإدخال
  const rows = await restoreDump(sql, dump);
  console.log(`✅ تم الاسترجاع (${rows} صف)`);
  await sql.end();
}

main().catch((e) => {
  console.error("❌", e instanceof Error ? e.message : e);
  process.exit(1);
});
