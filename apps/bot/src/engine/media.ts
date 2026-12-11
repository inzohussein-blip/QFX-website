import { bucket, publicMediaUrl } from "@qfx/shared/storage";
import { getEnv } from "../env";

/** يرفع صورة إلى Railway Storage Bucket ويرجع رابطها العام عبر الموقع (/media/...) — يُستخدم كـ photo_url */
export async function uploadImage(path: string, png: Buffer | Uint8Array, contentType = "image/png"): Promise<string | null> {
  const b = bucket();
  if (!b) {
    console.warn("[media] bucket not configured (S3_*) — skipping image");
    return null;
  }
  try {
    await b.put(path, new Uint8Array(png), contentType);
    return publicMediaUrl(path, getEnv().siteUrl);
  } catch (e) {
    console.error("[media] upload", e instanceof Error ? e.message : e);
    return null;
  }
}
