import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (v: string) => createHash("sha256").update(v).digest();
import { ALL_TAGS } from "@/lib/cache-tags";

/**
 * تحديث فوري عند الطلب: البوت يناديه بعد نشر توصية أو خبر، فتظهر في الموقع خلال ثوانٍ،
 * بينما تبقى الصفحات مخزّنة بقية الوقت (توفير استدعاءات Vercel وكتابات ISR).
 *   POST /api/revalidate  Authorization: Bearer <REVALIDATE_SECRET>  {"tags":["signals","news"]}
 */
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return NextResponse.json({ ok: false }, { status: 401 });
  let body: { tags?: unknown; all?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* جسم فارغ = لا شيء */
  }
  // all: كل الكاش (يُستدعى عند إقلاع الخادم لأن البناء يتم بدون قاعدة بيانات)
  if (body.all === true) {
    for (const t of ALL_TAGS) revalidateTag(t, { expire: 0 });
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, all: true });
  }
  const tags = (Array.isArray(body.tags) ? body.tags : []).filter((t): t is string => typeof t === "string" && ALL_TAGS.includes(t));
  for (const t of tags) revalidateTag(t, { expire: 0 });
  // صفحات تعتمد على أكثر من وسم
  if (tags.includes("signals")) ["/", "/signals", "/performance"].forEach((p) => revalidatePath(p));
  if (tags.includes("news")) ["/", "/feed"].forEach((p) => revalidatePath(p));
  return NextResponse.json({ ok: true, tags });
}
