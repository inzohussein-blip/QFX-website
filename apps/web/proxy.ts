import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, gateToken, isGatedPath, sameText } from "@/lib/admin-gate";

/** يخفي لوحة الإدارة وصفحات دخول الفريق خلف رابط سري (ADMIN_GATE) */
export async function proxy(req: NextRequest) {
  const secret = process.env.ADMIN_GATE;
  const { pathname, searchParams } = req.nextUrl;
  if (!secret || !isGatedPath(pathname)) return NextResponse.next();

  const token = await gateToken(secret);
  const key = searchParams.get("k");
  if (pathname === "/login" && key !== null && sameText(await gateToken(key), token)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("k");
    const res = NextResponse.redirect(url);
    res.cookies.set(GATE_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 86400 });
    return res;
  }
  if (sameText(req.cookies.get(GATE_COOKIE)?.value ?? "", token)) return NextResponse.next();

  // نفس صفحة 404 العادية — لا شيء يدل على وجود لوحة
  return NextResponse.rewrite(new URL("/_gate-not-found", req.url), { status: 404 });
}

export const config = { matcher: ["/admin/:path*", "/login", "/mfa", "/staff/:path*"] };
