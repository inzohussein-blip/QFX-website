import { getEnv } from "../env";

/**
 * يبلّغ الموقع بأن بيانات تغيّرت حتى يحدّث صفحاته الثابتة فوراً (revalidateTag).
 * بفضله تبقى صفحات الموقع مخزّنة لفترات طويلة ولا تُعاد إلا عند تغيّر فعلي —
 * أقل استدعاءات دوال وكتابات ISR على Vercel/Railway.
 * الطلبات تُجمَّع (debounce 5 ثوانٍ) فدورة تنشر 10 توصيات تُرسل طلباً واحداً.
 */
type Tag = "signals" | "news" | "articles";
const dirty = new Set<Tag>();
let timer: ReturnType<typeof setTimeout> | undefined;

export function markDirty(tag: Tag) {
  const env = getEnv();
  if (!env.siteUrl || !env.revalidateSecret) return;
  dirty.add(tag);
  if (timer) return;
  timer = setTimeout(() => void flushRevalidate(), 5000);
  timer.unref?.();
}

export async function flushRevalidate() {
  if (timer) clearTimeout(timer);
  timer = undefined;
  if (!dirty.size) return;
  const tags = [...dirty];
  dirty.clear();
  const env = getEnv();
  try {
    const r = await fetch(`${env.siteUrl}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.revalidateSecret}` },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.warn("[revalidate] site answered", r.status);
  } catch (e) {
    console.warn("[revalidate] failed", e instanceof Error ? e.message : e);
  }
}
