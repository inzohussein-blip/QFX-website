import { bucket, safeKey } from "@qfx/shared/storage";

/**
 * الصور العامة: /media/<key> → تحويل لرابط موقّع من Railway Bucket (الخروج من الـBucket مجاني،
 * والخادم لا ينقل بايتات الصورة). المتصفح وتيليجرام يتبعان التحويل، ويُخزَّن التحويل 50 دقيقة.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  let key: string | null;
  try {
    key = safeKey(parts.map(decodeURIComponent).join("/"));
  } catch {
    return new Response("not found", { status: 404 }); // ترميز % غير صالح
  }
  const b = bucket();
  if (!key || !b) return new Response("not found", { status: 404 });
  const url = await b.presign(key, "GET", 3600);
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "public, max-age=3000" } });
}
