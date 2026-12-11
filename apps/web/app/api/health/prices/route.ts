import { NextResponse } from "next/server";
import { priceHealth } from "@/lib/site-health";

// فحص مصادر الأسعار لأدوات المراقبة (مثل سير عمل site-health في GitHub):
// 200 = كل الأسواق بأسعار حقيقية، 503 = سوق واحد على الأقل يعرض بيانات توضيحية.
export const dynamic = "force-dynamic";

export async function GET() {
  const h = await priceHealth();
  return NextResponse.json({ ...h, at: new Date().toISOString() }, { status: h.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
