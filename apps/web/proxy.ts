import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, adminHost, gateToken, isGatedPath, routeForHost, sameText } from "@/lib/admin-gate";

const NOINDEX = "noindex, nofollow, noarchive";
const notFound = (req: NextRequest) => NextResponse.rewrite(new URL("/_gate-not-found", req.url), { status: 404 });

export async function proxy(req: NextRequest) {
  const { pathname, searchParams, search } = req.nextUrl;
  const panel = adminHost();
  const route = routeForHost(req.headers.get("host"), pathname, panel);

  if (route === "not-found") return notFound(req);
  if (route === "to-admin") return NextResponse.redirect(new URL("/admin", `https://${panel}`));
  if (route === "to-site") {
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://qfx-group.com").replace(/\/$/, "");
    return NextResponse.redirect(`${site}${pathname}${search}`);
  }

  const pass = () => {
    const res = NextResponse.next();
    if (panel) res.headers.set("X-Robots-Tag", NOINDEX);
    return res;
  };

  const secret = process.env.ADMIN_GATE;
  if (!secret || !isGatedPath(pathname)) return panel ? pass() : NextResponse.next();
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
