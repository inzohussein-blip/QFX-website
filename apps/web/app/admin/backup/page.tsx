import { Download } from "lucide-react";
import { redirect } from "next/navigation";
import { RestoreForm } from "@/components/admin/restore-form";
import { PageHeader, Section } from "@/components/admin/ui";
import { buttonVariants } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/admin/format";
import { getAdminContext } from "@/lib/admin/session";
import { loadState } from "@/lib/admin/settings";
import { bucket } from "@qfx/shared/storage";

/** النسخ اليومية التي يرفعها البوت إلى الـBucket (backups/db/) مع روابط تنزيل مؤقتة */
async function dailyBackups() {
  const b = bucket();
  if (!b) return null;
  try {
    const list = (await b.list("backups/db/", 100)).filter((f) => f.key.endsWith(".json.gz"));
    return await Promise.all(list.map(async (f) => ({ ...f, url: await b.presign(f.key, "GET", 600) })));
  } catch {
    return null;
  }
}

export const metadata = { title: "النسخ الاحتياطي" };

export default async function BackupPage() {
  const ctx = (await getAdminContext())!;
  if (ctx.role !== "admin") redirect("/admin");
  const last = await loadState<{ at?: string }>(ctx, "backup", {});
  const daily = await dailyBackups();
  const old = !last.at || Date.now() - new Date(last.at).getTime() > 7 * 86400_000;
  return (
    <>
      <PageHeader title="النسخ الاحتياطي" description="نسخة كاملة من إعدادات البوت والقوالب وتنبيهات الأسعار والتوصيات والعملاء. لا تحتوي التوكنات أو المفاتيح (تبقى في متغيرات البيئة)." />
      <div className="space-y-6">
        <Section
          title="🗄️ النسخ اليومية التلقائية لقاعدة البيانات"
          description="يأخذ البوت كل يوم نسخة كاملة من كل الجداول (العملاء، التوصيات، الأخبار، الإعدادات…) ويحفظها مضغوطة في Railway Bucket، ويحتفظ بآخر 14 نسخة."
        >
          {daily === null ? (
            <p className="text-sm text-muted-foreground">الـBucket غير مربوط بالموقع (متغيرات S3_*).</p>
          ) : daily.length ? (
            <ul className="divide-y divide-border rounded-lg border border-border text-sm">
              {daily.map((f) => (
                <li key={f.key} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span dir="ltr" className="font-mono text-xs">{f.key.replace("backups/db/", "")}</span>
                  <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(f.size / 1024))} KB · {fmtDateTime(f.modified)}</span>
                  <a href={f.url} className="inline-flex items-center gap-1 text-primary"><Download className="h-4 w-4" /> تنزيل</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">لا توجد نسخ بعد — أول نسخة تُؤخذ خلال دقائق من تشغيل البوت ثم مرة كل يوم.</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            الاسترجاع (يستبدل كل البيانات): من جهاز فيه المشروع مع DATABASE_URL و S3_* شغّل <code dir="ltr">npm run restore-backup -w @qfx/bot</code> لعرض النسخ، ثم أضف اسم النسخة و <code dir="ltr">--yes</code>.
          </p>
        </Section>
        <Section title="💾 تنزيل نسخة كاملة" description={`آخر نسخة: ${last.at ? fmtDateTime(last.at) : "لم تُنزّل بعد"}`}>
          {old && <p className="mb-3 text-sm text-gold">مرّ أكثر من 7 أيام بدون نسخة — يُنصح بتنزيل واحدة الآن.</p>}
          <a href="/admin/backup/export" className={buttonVariants()}>
            <Download className="h-4 w-4" /> تنزيل النسخة (JSON)
          </a>
          <p className="mt-3 text-xs text-muted-foreground">هذه النسخة للإعدادات والمحتوى. النسخة الكاملة لقاعدة البيانات تُؤخذ تلقائياً كل يوم (القسم أعلاه).</p>
        </Section>
        <Section title="♻️ استرجاع نسخة" description="يستبدل أقسام الإعدادات (بعد التحقق من كل قيمة)، ويضيف تنبيهات الأسعار والمقالات والروابط غير الموجودة. التوصيات والعملاء والأخبار لا تُستبدل.">
          <RestoreForm />
        </Section>
      </div>
    </>
  );
}
