/**
 * صور الرفع الجديدة تُحفظ بنسختين جاهزتين (لا يصغّرها الخادم عند العرض):
 *  - <id>.r.webp     عرض حتى 1600px (المقال، تيليجرام، المشاركة)
 *  - <id>.r.sm.webp  عرض 640px (البطاقات، الجوال، المعاينات)
 * علامة ".r." تعني أن النسخة الصغيرة موجودة؛ الصور القديمة تُعرض كما هي.
 */
const RESPONSIVE = /\.r\.webp$/;

export const SMALL_WIDTH = 640;
export const isSmallVariant = (key: string) => key.endsWith(".r.sm.webp");
export const smallKeyOf = (key: string) => key.replace(RESPONSIVE, ".r.sm.webp");

/** رابط النسخة الصغيرة إن وُجدت، وإلا الرابط نفسه */
export function smallUrl(url: string): string {
  const [path, q] = url.split("?");
  if (!RESPONSIVE.test(path)) return url;
  return smallKeyOf(path) + (q ? `?${q}` : "");
}

/** srcset للنسختين (للصور الجديدة فقط) */
export function mediaSrcSet(url: string): string | undefined {
  const sm = smallUrl(url);
  return sm === url ? undefined : `${sm} ${SMALL_WIDTH}w, ${url} 1600w`;
}
