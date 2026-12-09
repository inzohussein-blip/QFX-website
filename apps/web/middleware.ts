import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * تجديد جلسة Supabase (توكن الدخول في الكوكيز) — فقط في الصفحات التي تقرأ الجلسة على الخادم.
 * الصفحات العامة لا تمر عبر الـ middleware إطلاقاً (توفير لاستدعاءات Edge في Vercel)،
 * ورمز الإحالة ?ref= يحفظه المتصفح بعد موافقة الزائر (components/consent/provider.tsx).
 * صلاحيات لوحة الإدارة تُفحص في app/admin/layout.tsx وفي كل إجراء.
 */
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const hasSession = req.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!isSupabaseConfigured || !hasSession) return res;
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        toSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return res;
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*", "/mfa/:path*", "/login/:path*", "/auth/:path*"],
};
