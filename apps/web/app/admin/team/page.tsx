import Link from "next/link";
import { redirect } from "next/navigation";
import { AddMemberForm, ResetAccess, RoleSelect } from "@/components/admin/team-ui";
import { PageHeader, Section } from "@/components/admin/ui";
import { fmtDateTime } from "@/lib/admin/format";
import { getAdminContext, ROLE_LABEL, type StaffRole } from "@/lib/admin/session";

export const metadata = { title: "الفريق" };

export default async function TeamPage() {
  const ctx = (await getAdminContext())!;
  if (ctx.role !== "admin") redirect("/admin");
  const { data } = await ctx.db
    .from("profiles")
    .select("id, email, full_name, role, disabled, totp_enabled, last_login_at, created_at")
    .order("created_at");
  const staff = data ?? [];
  return (
    <>
      <PageHeader
        title="الفريق"
        description="المدير يتحكم بكل شيء. المحرر يكتب وينشر ويوافق ويغيّر المحتوى والإعدادات، بدون إدارة الفريق والنسخ الاحتياطي. المشاهد يرى فقط. كل إجراء يُسجَّل باسم صاحبه."
        actions={
          <Link href="/staff/security" className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">
            أمان حسابي
          </Link>
        }
      />
      <div className="space-y-6">
        <Section title="إضافة عضو للفريق" description="تظهر كلمة مرور مؤقتة مرة واحدة — أرسلها للعضو، وبعد دخوله يغيّرها ويفعّل التحقق بخطوتين من «أمان الحساب».">
          <AddMemberForm />
        </Section>
        <Section title={`الفريق (${staff.filter((p) => !p.disabled).length})`}>
          <ul className="divide-y divide-border">
            {staff.map((p) => (
              <li key={p.id} className={`flex flex-wrap items-center gap-3 py-3 ${p.disabled ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {p.full_name ?? "—"}{" "}
                    <span className="ms-2 rounded bg-primary/15 px-1.5 text-[11px] text-primary">{p.disabled ? "موقوف" : ROLE_LABEL[p.role as StaffRole]}</span>
                    {p.totp_enabled && <span className="ms-1 rounded bg-success/15 px-1.5 text-[11px] text-success">رمز تحقق</span>}
                  </p>
                  <p className="num text-xs text-muted-foreground" dir="ltr">{p.email}</p>
                  <p className="text-xs text-muted-foreground">آخر دخول: {p.last_login_at ? fmtDateTime(p.last_login_at) : "—"}</p>
                </div>
                <RoleSelect id={p.id} role={p.disabled ? "disabled" : p.role} self={p.id === ctx.user.id} />
                {p.id !== ctx.user.id && <ResetAccess id={p.id} />}
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
