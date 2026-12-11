import "server-only";
import { bucket, publicMediaUrl } from "@qfx/shared/storage";
import { siteConfig } from "@/config/site";
import type { AdminContext } from "./session";
import { isSmallVariant } from "@/lib/media-variants";

export interface MediaItem {
  name: string;
  url: string;
  size: number | null;
  created_at: string | null;
}

const DEMO_MEDIA = ["/demo/1.svg", "/demo/2.svg", "/demo/3.svg"];

/** ملفات مكتبة الصور (Railway Storage Bucket) — صور الجذر فقط (صور الشارت في charts/ مستبعدة) */
export async function listMedia(ctx: AdminContext): Promise<MediaItem[]> {
  const b = bucket();
  if (ctx.demo || !b) return DEMO_MEDIA.map((url, i) => ({ name: `demo-${i + 1}.jpg`, url, size: null, created_at: null }));
  try {
    const files = await b.list("", 500);
    return files
      .filter((f) => !f.key.includes("/") && !f.key.startsWith(".") && !isSmallVariant(f.key))
      .slice(0, 200)
      .map((f) => ({ name: f.key, url: publicMediaUrl(f.key, siteConfig.url), size: f.size, created_at: f.modified || null }));
  } catch (e) {
    console.error("[media]", e instanceof Error ? e.message : e);
    return [];
  }
}
