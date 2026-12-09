import { after, NextResponse, type NextRequest } from "next/server";
import { getLink, recordClick, safeTarget } from "@/lib/links";

/** رابط خارجي متتبَّع: /go/telegram-bio → رابط الوسيط. النقرة تُسجَّل بعد إرسال التحويل (لا تأخير للزائر) */
/** تحويل بمسار نسبي: يعمل خلف أي بروكسي (Vercel/Railway) دون الاعتماد على اسم المضيف الداخلي */
const local = (path: string) => new Response(null, { status: 307, headers: { location: path, "cache-control": "no-store" } });

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const link = await getLink(code);
  const target = link && link.kind === "go" ? safeTarget(link) : null;
  if (!link || !target) return local("/");
  const h = new Headers(req.headers);
  after(() => recordClick(link, h).catch(() => {}));
  const res = NextResponse.redirect(target, 307);
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex");
  return res;
}
