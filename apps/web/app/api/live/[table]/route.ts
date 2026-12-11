import { getNews, getSignals } from "@/lib/data";
import { jsonWithEtag } from "@/lib/etag-response";

/**
 * تحديث القوائم الحية في الصفحات (بديل Realtime): المتصفح يسأل كل دقيقة والتبويب ظاهر.
 * يُقرأ من الكاش المشترك (يتحدّث فور النشر) — لا يلمس قاعدة البيانات في كل طلب.
 * البيانات عامة: المتصفح يحتفظ بها 30 ثانية، وCloudflare/الخوادم الوسيطة 30 ثانية، ثم ETag يوفّر إعادة الإرسال.
 */
export async function GET(req: Request, { params }: { params: Promise<{ table: string }> }) {
  const { table } = await params;
  const res = table === "signals" ? await getSignals(100) : table === "news" ? await getNews(50) : null;
  if (!res) return new Response("not found", { status: 404 });
  return jsonWithEtag(req, res.data, "public, max-age=30, s-maxage=30, stale-while-revalidate=60");
}
