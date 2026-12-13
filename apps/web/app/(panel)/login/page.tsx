import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getStaffSession } from "@/lib/auth/staff";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "دخول الفريق", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: nextRaw } = await searchParams;
  const next = nextRaw?.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/admin";
  const s = await getStaffSession();
  if (s && !s.pendingMfa) redirect(next);

  return (
      <Card className="mx-auto w-full max-w-md p-8">
        <h1 className="text-2xl font-bold">تسجيل الدخول</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">هذه الصفحة لفريق لوحة التحكم فقط.</p>
        <div className="mt-6">
          <LoginForm next={next} />
        </div>
      </Card>
  );
}
