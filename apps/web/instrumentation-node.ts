/** إقلاع خادم Node: ترحيلات قاعدة البيانات ثم تحديث الكاش (يُستورد من instrumentation.ts فقط) */
import { createSql } from "@qfx/shared/pg-db";
import { findMigrationsDir, migrate } from "@qfx/shared/pg-migrate";
import { startBotWatch } from "./lib/uptime-watch";
import { startMediaMigration } from "./lib/media-migrate";
import { quietClientAborts } from "./lib/quiet-aborts";

export async function onNodeStart() {
  if (process.env.NEXT_PHASE !== "phase-production-build") quietClientAborts();
  const url = process.env.DATABASE_URL;
  if (!url || process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const sql = createSql(url, { max: 1 });
    const applied = await migrate(sql, findMigrationsDir());
    if (applied.length) console.log(`[qfx-web] migrations applied: ${applied.join(", ")}`);
    await sql.end({ timeout: 5 });
  } catch (e) {
    console.error("[qfx-web] migration failed", e instanceof Error ? e.message : e);
  }

  // البناء على Railway يتم بدون قاعدة بيانات فتُبنى الصفحات فارغة — نحدّث كل الكاش بعد بدء الاستماع
  const secret = process.env.REVALIDATE_SECRET;
  if (secret && process.env.NODE_ENV === "production") {
    setTimeout(() => {
      fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/revalidate`, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        body: JSON.stringify({ all: true }),
      }).catch((e) => console.error("[qfx-web] startup revalidate", e instanceof Error ? e.message : e));
    }, 3000).unref?.();
  }

  // فحص متغيرات دخول المدير (بدون طباعة القيم)
  {
    const strip = (v?: string) => (v ?? "").trim().replace(/^(["'])(.*)\1$/s, "$2").trim();
    const email = strip(process.env.ADMIN_EMAIL);
    const pass = strip(process.env.ADMIN_PASSWORD);
    if (email || pass) {
      const issues = [!email.includes("@") && "ADMIN_EMAIL is not an email", pass.length < 10 && `ADMIN_PASSWORD has ${pass.length} characters (needs 10+)`].filter(Boolean);
      console.log(`[auth] env admin login ${issues.length ? `DISABLED: ${issues.join("; ")}` : "ready"}`);
    }
  }

  startBotWatch();
  startMediaMigration();
}
