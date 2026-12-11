import { getClient } from "@/lib/auth/client";
import { getPaidSignals } from "@/lib/data";
import { jsonWithEtag } from "@/lib/etag-response";

/**
 * التوصيات الخاصة لعملاء الخطة المميزة فقط (تُفعّل يدوياً من اللوحة).
 * خاصة بكل عميل: المتصفح يحتفظ بها 60 ثانية، وبعدها ETag يعيد 304 إذا لم يتغيّر شيء.
 */
const CC = "private, max-age=60";

export async function GET(req: Request) {
  const client = await getClient();
  if (!client) return jsonWithEtag(req, { status: "guest", signals: [] }, CC);
  if (!client.paid) return jsonWithEtag(req, { status: "free", signals: [] }, CC);
  return jsonWithEtag(req, { status: "paid", signals: await getPaidSignals(50) }, CC);
}
