import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="container flex justify-center py-16">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-bold">دخول فريق QFX</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">هذه الصفحة لفريق لوحة التحكم فقط.</p>
        <div className="mt-6">
          <LoginForm next={next} />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-center text-sm text-muted-foreground">
          عميل؟ لا تحتاج كلمة مرور —{" "}
          <Link href="/account" className="text-primary hover:underline">
            رقمك وإعداداتك من هنا
          </Link>
        </p>
      </Card>
    </div>
  );
}
