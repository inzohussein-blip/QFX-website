import "server-only";
import { createHash } from "node:crypto";

/**
 * يرد بـJSON مع ETag؛ إذا كانت نسخة المتصفح مطابقة يرد 304 بلا جسم (توفير في نقل البيانات).
 * cacheControl يحدد كم يحتفظ المتصفح/Cloudflare بالرد قبل أن يسأل من جديد.
 */
export function jsonWithEtag(req: Request, data: unknown, cacheControl: string): Response {
  const body = JSON.stringify(data);
  const etag = `W/"${createHash("sha1").update(body).digest("base64url").slice(0, 22)}"`;
  // الردود الخاصة تختلف حسب العميل (الكوكي)، والعامة لا — حتى تُخزَّن مرة واحدة للجميع
  const headers: Record<string, string> = { "cache-control": cacheControl, etag };
  if (cacheControl.startsWith("private")) headers.vary = "Cookie";
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").some((t) => t.trim() === etag)) return new Response(null, { status: 304, headers });
  return new Response(body, { headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
}
