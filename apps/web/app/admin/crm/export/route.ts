import { NextResponse } from "next/server";
import { audit, getAdminContext } from "@/lib/admin/session";

const esc = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // منع حقن الصيغ في Excel
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET() {
  const ctx = await getAdminContext();
  // بيانات العملاء الشخصية: التصدير للمدير فقط، وكل تصدير يُسجَّل في سجل النشاط
  if (!ctx || ctx.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const { data } = await ctx.db.from("leads").select("*").order("created_at", { ascending: false });
  const cols = ["created_at", "public_id", "full_name", "telegram_username", "phone", "email", "broker_account_id", "status", "plan", "paid_until", "topics", "referral_source", "notes", "last_seen_at"];
  await audit(ctx, "crm.export", null, { rows: data?.length ?? 0 });
  const csv = "﻿" + [cols.join(","), ...(data ?? []).map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(","))].join("\n");
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="qfx-leads-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
