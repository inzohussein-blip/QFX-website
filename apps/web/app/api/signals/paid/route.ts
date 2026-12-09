import { getClient } from "@/lib/auth/client";
import { getPaidSignals } from "@/lib/data";

/** التوصيات الخاصة لعملاء الخطة المميزة فقط (تُفعّل يدوياً من اللوحة) */
export async function GET() {
  const client = await getClient();
  const headers = { "cache-control": "private, no-store" };
  if (!client) return Response.json({ status: "guest", signals: [] }, { headers });
  if (!client.paid) return Response.json({ status: "free", signals: [] }, { headers });
  return Response.json({ status: "paid", signals: await getPaidSignals(50) }, { headers });
}
