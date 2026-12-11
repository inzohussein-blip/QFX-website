import { getClient } from "@/lib/auth/client";
import { getDb } from "@/lib/db";
import { jsonWithEtag } from "@/lib/etag-response";

/** نقاش العملاء تحت الأخبار والتوصيات (قراءة للجميع، كتابة لصاحب رقم QFX) */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "cache-control": "no-store" };
const col = (t: string | null) => (t === "news" ? "news_id" : t === "signal" ? "signal_id" : null);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const column = col(u.searchParams.get("target"));
  const id = u.searchParams.get("id") ?? "";
  const db = getDb();
  if (!db || !column || !UUID.test(id)) return Response.json({ comments: [] }, { headers: NO_STORE });
  const [{ data }, me] = await Promise.all([
    db.from("comments").select("id, author_id, author_name, body, created_at").eq(column, id).order("created_at", { ascending: true }).limit(200),
    getClient(),
  ]);
  // لا نكشف معرّفات العملاء: نُرجع فقط هل التعليق لك
  const comments = (data ?? []).map(({ author_id, ...c }) => ({ ...c, mine: author_id === me?.id }));
  // يختلف حسب العميل (حقل mine) — خاص بالمتصفح، و304 إذا لم تتغيّر التعليقات
  return jsonWithEtag(req, { comments }, "private, max-age=20");
}

export async function POST(req: Request) {
  const me = await getClient();
  if (!me) return Response.json({ error: "login" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { target?: string; id?: string; body?: string } | null;
  const column = col(b?.target ?? null);
  const text = String(b?.body ?? "").trim().slice(0, 2000);
  if (!column || !UUID.test(b?.id ?? "") || !text) return Response.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await getDb()!
    .from("comments")
    .insert({ author_id: me.id, author_name: me.full_name.split(" ")[0]!.slice(0, 40), [column]: b!.id, body: text })
    .select("id, author_name, body, created_at")
    .single();
  if (error) {
    const rate = /rate_limited/.test(error.message);
    if (!rate) console.error("[comments]", error.message);
    return Response.json({ error: rate ? "rate" : "failed" }, { status: rate ? 429 : 500 });
  }
  return Response.json({ comment: { ...data, mine: true } }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const me = await getClient();
  const id = new URL(req.url).searchParams.get("cid") ?? "";
  if (!me || !UUID.test(id)) return Response.json({ ok: false }, { status: 400 });
  await getDb()!.from("comments").delete().eq("id", id).eq("author_id", me.id);
  return Response.json({ ok: true }, { headers: NO_STORE });
}
