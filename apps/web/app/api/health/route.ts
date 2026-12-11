/** فحص تشغيل خفيف للمراقبين (UptimeRobot / البوت) — لا يلمس قاعدة البيانات */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true, time: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
}
