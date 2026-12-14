import { NextResponse, type NextRequest } from "next/server";
import { isScanner } from "@/lib/bots";
import { GATE_COOKIE, adminHost, gateToken, isGatedPath, routeForHost, sameText } from "@/lib/admin-gate";

const NOINDEX = "noindex, nofollow, noarchive";
const notFound = (req: NextRequest) => NextResponse.rewrite(new URL("/_gate-not-found", req.url), { status: 404 });

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  // ماسحات الثغرات ومساراتها (/.env و*.php...): 404 فارغة قبل أي معالجة أو رسم صفحة
  if (isScanner(req.headers.get("user-agent"), pathname)) return new NextResponse(null, { status: 404 });
  const panel = adminHost();
  const host = req.headers.get("host");
  const route = routeForHost(host, pathname, panel);
  const onPanel = Boolean(panel) && host?.split(":")[0].toLowerCase() === panel;

  if (route === "not-found") return notFound(req);
  if (route === "to-admin") return NextResponse.redirect(`https://${panel}/admin`);

  const pass = () => {
    const res = NextResponse.next();
    if (onPanel) res.headers.set("X-Robots-Tag", NOINDEX);
    return res;
  };

  const secret = process.env.ADMIN_GATE;
  if (!secret || !isGatedPath(pathname)) return pass();
  const token = await gateToken(secret);
  const key = searchParams.get("k");
  if (pathname === "/login" && key !== null && sameText(await gateToken(key), token)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("k");
    const res = NextResponse.redirect(url);
    res.cookies.set(GATE_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 86400 });
    return res;
  }
  if (sameText(req.cookies.get(GATE_COOKIE)?.value ?? "", token)) return pass();
  return notFound(req);
}

// كل المسارات عدا ملفات البناء الثابتة
export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
