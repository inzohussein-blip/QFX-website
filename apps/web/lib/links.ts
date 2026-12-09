import "server-only";
import { unstable_cache } from "next/cache";
import { siteConfig } from "@/config/site";
import { demoDb } from "@/lib/admin/demo";
import { TAGS } from "@/lib/cache-tags";
import { getServerClient, getServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface TrackedLink {
  id: string;
  code: string;
  kind: "go" | "ref";
  target_url: string;
  label: string;
  channel: string;
  active: boolean;
  created_at: string;
}

export const LINK_CHANNELS: Record<string, string> = {
  telegram: "تيليجرام",
  instagram: "إنستغرام",
  tiktok: "تيك توك",
  youtube: "يوتيوب",
  x: "X",
  whatsapp: "واتساب",
  website: "الموقع",
  partner: "شريك",
  ads: "إعلان ممول",
  other: "أخرى",
};

export const CODE_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;

/** الرابط من كاش مشترك (ساعة، ويُحدَّث فوراً عند التعديل من اللوحة) — لا استعلام مع كل نقرة */
const readLink = unstable_cache(
  async (code: string): Promise<TrackedLink | null> => {
    const sb = getServerClient();
    if (!sb) return null;
    const { data } = await sb.from("tracked_links").select("*").eq("code", code).eq("active", true).maybeSingle<TrackedLink>();
    return data ?? null;
  },
  ["tracked-link"],
  { tags: [TAGS.links], revalidate: 3600 },
);

export async function getLink(code: string): Promise<TrackedLink | null> {
  if (!CODE_RE.test(code)) return null;
  if (!isSupabaseConfigured) {
    const rows = demoDb().t("tracked_links") as unknown as TrackedLink[];
    return rows.find((r) => r.code === code && r.active) ?? null;
  }
  return readLink(code);
}

/** تصنيف الجهاز من الـ User-Agent؛ الزواحف لا تُحسب نقرات */
export function deviceOf(ua: string): "mobile" | "desktop" | "bot" {
  if (/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegrambot|discord|curl|wget|headless/i.test(ua)) return "bot";
  return /mobile|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop";
}

/** يسجّل نقرة بلا بيانات شخصية: الدولة (من رأس المنصة) والجهاز ونطاق المُحيل فقط */
export async function recordClick(link: TrackedLink, h: Headers) {
  const device = deviceOf(h.get("user-agent") ?? "");
  if (device === "bot") return;
  const country = (h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry") ?? "").slice(0, 2).toUpperCase() || null;
  let referrer: string | null = null;
  try {
    const r = h.get("referer");
    if (r) {
      const host = new URL(r).hostname.replace(/^www\./, "");
      if (host !== new URL(siteConfig.url).hostname.replace(/^www\./, "")) referrer = host.slice(0, 120);
    }
  } catch {}
  const row = { link_id: link.id, country, device, referrer };
  if (!isSupabaseConfigured) {
    demoDb().t("link_clicks").push({ id: Date.now(), created_at: new Date().toISOString(), ...row });
    return;
  }
  await getServiceClient()?.from("link_clicks").insert(row);
}

/** وجهة آمنة: روابط http(s) فقط للخارجي، ومسار داخلي يبدأ بـ / للإحالة */
export function safeTarget(link: TrackedLink): string | null {
  if (link.kind === "ref") {
    const path = link.target_url.startsWith("/") && !link.target_url.startsWith("//") ? link.target_url : "/";
    const u = new URL(path, "http://x");
    u.searchParams.set("ref", link.code);
    return u.pathname + u.search;
  }
  try {
    const u = new URL(link.target_url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
