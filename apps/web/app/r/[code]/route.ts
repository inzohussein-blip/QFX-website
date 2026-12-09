import { after, type NextRequest } from "next/server";
import { getLink, recordClick, safeTarget } from "@/lib/links";
import { sanitizeRef } from "@/lib/referral";

/**
 * رابط إحالة: /r/ahmed → /?ref=ahmed (أو المسار المحدد). حفظ الإحالة نفسه يتم في المتصفح
 * بعد موافقة الزائر على كوكيز التسويق. الرموز غير المسجّلة تُمرَّر كإحالة عادية بلا تتبع.
 */
/** تحويل بمسار نسبي: يعمل خلف أي بروكسي (Vercel/Railway) دون الاعتماد على اسم المضيف الداخلي */
const local = (path: string) => new Response(null, { status: 307, headers: { location: path, "cache-control": "no-store" } });

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const raw = (await params).code;
  const link = await getLink(raw.toLowerCase());
  if (link?.kind === "ref") {
    const h = new Headers(req.headers);
    after(() => recordClick(link, h).catch(() => {}));
    return local(safeTarget(link) ?? "/");
  }
  const ref = sanitizeRef(raw);
  return local(ref ? `/?ref=${ref}` : "/");
}
