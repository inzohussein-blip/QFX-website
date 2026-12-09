// يطبّق ملفات db/migrations/*.sql بالترتيب مرة واحدة لكل ملف (جدول schema_migrations).
// يُستدعى عند تشغيل الموقع والبوت؛ قفل advisory يمنع تطبيقها مرتين بالتوازي.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Sql } from "./pg-db";

export function findMigrationsDir(start = process.cwd()): string | null {
  if (process.env.MIGRATIONS_DIR && existsSync(process.env.MIGRATIONS_DIR)) return process.env.MIGRATIONS_DIR;
  let dir = start;
  for (let i = 0; i < 6; i++) {
    const cand = path.join(dir, "db", "migrations");
    if (existsSync(cand)) return cand;
    dir = path.dirname(dir);
  }
  return null;
}

export async function migrate(sql: Sql, dir = findMigrationsDir()): Promise<string[]> {
  if (!dir) throw new Error("db/migrations not found (set MIGRATIONS_DIR)");
  const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const applied: string[] = [];
  await sql.begin(async (tx) => {
    await tx.unsafe("select pg_advisory_xact_lock(727274)");
    await tx.unsafe("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await tx.unsafe("select name from schema_migrations")).map((r) => r.name as string));
    for (const f of files) {
      if (done.has(f)) continue;
      await tx.unsafe(readFileSync(path.join(dir, f), "utf8"));
      await tx.unsafe("insert into schema_migrations (name) values ($1)", [f]);
      applied.push(f);
    }
  });
  return applied;
}
