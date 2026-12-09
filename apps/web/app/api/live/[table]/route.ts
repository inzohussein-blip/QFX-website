import { getNews, getSignals } from "@/lib/data";

/**
 * تحديث القوائم الحية في الصفحات (بديل Realtime): المتصفح يسأل كل 45 ثانية والتبويب ظاهر.
 * يُقرأ من الكاش المشترك (يتحدّث فور النشر) — لا يلمس قاعدة البيانات في كل طلب.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ table: string }> }) {
  const { table } = await params;
  const res = table === "signals" ? await getSignals(100) : table === "news" ? await getNews(50) : null;
  if (!res) return new Response("not found", { status: 404 });
  return Response.json(res.data, { headers: { "cache-control": "no-store" } });
}
