import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getStaffSession } from "@/lib/auth/staff";
import { signOut } from "../../login/actions";
import { PasswordForm, TotpForm } from "./security-forms";

export const metadata: Metadata = { title: "أمان الحساب", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function StaffSecurityPage({ searchParams }: { searchParams: Promise<{ mfa?: string }> }) {
  const s = await getStaffSession();
  if (!s) redirect("/login?next=/staff/security");
  if (s.pendingMfa) redirect("/mfa?next=/staff/security");
  const { mfa } = await searchParams;
  return (
    <div className="container max-w-2xl space-y-6 py-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">أمان الحساب</h1>
          <p className="text-sm text-muted-foreground" dir="ltr">{s.user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin" className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">اللوحة</Link>
          <form action={signOut}>
            <button className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">خروج</button>
          </form>
        </div>
      </div>
      {mfa === "required" && !s.user.totp_enabled && (
        <p className="rounded-md bg-gold/10 p-3 text-sm text-gold">لوحة الإدارة تتطلب التحقق بخطوتين. فعّله هنا ثم ارجع للوحة.</p>
      )}
      <Card className="p-6">
        <h2 className="mb-4 font-bold">التحقق بخطوتين</h2>
        <TotpForm enabled={s.user.totp_enabled} />
      </Card>
      <Card className="p-6">
        <h2 className="mb-4 font-bold">تغيير كلمة المرور</h2>
        <PasswordForm />
      </Card>
    </div>
  );
}
