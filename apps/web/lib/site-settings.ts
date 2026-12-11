import "server-only";
import { normalizeContent, type SiteContent } from "@/config/site-content";
import { normalizeLinks, resolveLinks, type ResolvedLinks, type SiteLinks } from "@/config/site-links";
import { DEFAULT_THEME, isThemeId, type SiteThemeId } from "@/config/themes";
import { unstable_cache } from "next/cache";
import { demoDb } from "./admin/demo";
import { TAGS } from "./cache-tags";
import { getDb, isDbConfigured } from "./db";

export const APPEARANCE_KEY = "site.appearance";
export const CONTENT_KEY = "site.content";
export const LINKS_KEY = "site.links";

/** يقرأ مفتاح site.* (عام القراءة). بدون قاعدة بيانات يقرأ من قاعدة المعاينة حتى تظهر التعديلات أثناء التجربة */
const readFromDb = unstable_cache(
  async (key: string): Promise<unknown> => {
    const sb = getDb();
    if (!sb) return null;
    const { data } = await sb.from("settings").select("value").eq("key", key).maybeSingle();
    return data?.value ?? null;
  },
  ["site-setting"],
  { tags: [TAGS.site], revalidate: 3600 },
);

export async function readSiteSetting(key: string): Promise<unknown> {
  try {
    if (!isDbConfigured) {
      const { data } = await (demoDb() as unknown as { from: (t: string) => any }).from("settings").select("value").eq("key", key).maybeSingle(); // eslint-disable-line @typescript-eslint/no-explicit-any
      return data?.value ?? null;
    }
    return await readFromDb(key);
  } catch {
    return null;
  }
}

export async function getAppearance(): Promise<{ theme: SiteThemeId }> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_THEME;
  const theme = ((await readSiteSetting(APPEARANCE_KEY)) as { theme?: unknown } | null)?.theme;
  return { theme: isThemeId(theme) ? theme : isThemeId(fromEnv) ? fromEnv : DEFAULT_THEME };
}

export async function getSiteContent(): Promise<SiteContent> {
  return normalizeContent(await readSiteSetting(CONTENT_KEY));
}

/** المحفوظ من لوحة التحكم فقط (لصفحة التعديل) */
export async function getSavedLinks(): Promise<SiteLinks> {
  return normalizeLinks(await readSiteSetting(LINKS_KEY));
}

/** روابط الوكالة والتواصل كما تظهر في الموقع (اللوحة أولاً ثم متغيرات البيئة) */
export async function getSiteLinks(): Promise<ResolvedLinks> {
  return resolveLinks(await getSavedLinks(), {
    referralUrl: process.env.NEXT_PUBLIC_IB_REFERRAL_URL,
    brokerName: process.env.NEXT_PUBLIC_BROKER_NAME,
    telegramUrl: process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL,
  });
}
