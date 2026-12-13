import { bucket, isPrivateKey, legacyMediaBucket, mediaPublicBase, safeKey } from "@qfx/shared/storage";
import { copyFromLegacy } from "@/lib/media-migrate";

/**
 * الصور العامة: /media/<key>
 * - مع R2 (MEDIA_PUBLIC_URL): تحويل دائم إلى نطاق R2 العام — تُخدم من شبكة Cloudflare مباشرة وتُخزَّن سنة
 *   (المفاتيح لا تتغير). إن لم تُنسخ الصورة بعد من Railway Bucket تُنسخ أولاً.
 * - بدون R2: تحويل لرابط موقّع من Railway Bucket (الخادم لا ينقل بايتات الصورة)، ويُخزَّن التحويل 50 دقيقة.
 * مسارات النسخ الاحتياطية (backups/) لا تُعرض أبداً.
 */
const notFound = () => new Response("not found", { status: 404, headers: { "cache-control": "public, max-age=300" } });

export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  let key: string | null;
  try {
    key = safeKey(parts.map(decodeURIComponent).join("/"));
  } catch {
    return notFound(); // ترميز % غير صالح
  }
  if (!key || isPrivateKey(key)) return notFound();

  const pub = mediaPublicBase();
  if (pub) {
    const b = bucket();
    if (b && legacyMediaBucket() && !(await b.head(key)) && !(await copyFromLegacy(key))) return notFound();
    const location = `${pub}/${key.split("/").map(encodeURIComponent).join("/")}`;
    return new Response(null, { status: 301, headers: { location, "cache-control": "public, max-age=31536000, immutable" } });
  }

  const b = bucket();
  if (!b) return notFound();
  const url = await b.presign(key, "GET", 3600);
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "public, max-age=3000" } });
}
