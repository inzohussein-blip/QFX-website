import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { attachDevice } from "@/lib/auth/client";
import { sha256 } from "@/lib/auth/crypto";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "ربط جهازك", robots: { index: false } };

/** الربط يتم بضغطة زر (POST) — حتى لا تستهلك معاينات الروابط في واتساب/تيليجرام الرابط قبل العميل */
async function claim(form: FormData) {
  "use server";
  const t = String(form.get("t") ?? "");
  const db = getDb();
  if (!db || !/^[\w-]{20,64}$/.test(t)) redirect("/claim?e=invalid");
  const { data } = await db.from("leads").select("id, public_id, full_name, recovery_expires").eq("recovery_hash", sha256(`link:${t}`)).maybeSingle();
  if (!data || !data.recovery_expires || new Date(data.recovery_expires).getTime() < Date.now()) redirect("/claim?e=expired");
  // الرابط لمرة واحدة: التحديث المشروط يمنع استعماله من جهازين بنفس اللحظة
  const { data: used } = await db.from("leads").update({ recovery_hash: null, recovery_expires: null }).eq("id", data.id).eq("recovery_hash", sha256(`link:${t}`)).select("id");
  if (!used?.length) redirect("/claim?e=expired");
  await attachDevice(data);
  redirect("/account");
}

export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ t?: string; e?: string }> }) {
  const { t = "", e } = await searchParams;
  return (
    <div className="container flex justify-center py-16">
      <Card className="w-full max-w-md space-y-4 p-8 text-center">
        <h1 className="text-2xl font-bold">ربط هذا الجهاز برقمك</h1>
        {e ? (
          <p className="text-sm text-destructive">{e === "expired" ? "انتهت صلاحية الرابط أو استُخدم — اطلب رابطاً جديداً من الفريق." : "الرابط غير صالح."}</p>
        ) : (
          <form action={claim} className="space-y-4">
            <input type="hidden" name="t" value={t} />
            <p className="text-sm leading-7 text-muted-foreground">أرسل لك فريق QFX هذا الرابط. اضغط الزر لربط جهازك برقمك (الرابط يعمل مرة واحدة).</p>
            <Button type="submit" size="lg" className="w-full">ربط الجهاز</Button>
          </form>
        )}
      </Card>
    </div>
  );
}
