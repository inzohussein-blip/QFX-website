import { bucket, isPrivateKey, legacyMediaBucket } from "@qfx/shared/storage";

/** ينسخ صورة واحدة من Railway Bucket القديم إلى R2. يرجع true إن وُجدت ونُسخت */
export async function copyFromLegacy(key: string): Promise<boolean> {
  const from = legacyMediaBucket();
  const to = bucket();
  if (!from || !to || isPrivateKey(key)) return false;
  try {
    const obj = await from.get(key);
    if (!obj) return false;
    await to.put(key, obj.body, obj.contentType);
    return true;
  } catch (e) {
    console.error("[media-migrate]", key, e instanceof Error ? e.message : e);
    return false;
  }
}

let started = false;
/** عند الإقلاع: ينسخ كل الصور الناقصة من Railway Bucket إلى R2 (مرة واحدة، بالتتابع، ويتجاهل النسخ الاحتياطية) */
export function startMediaMigration() {
  const from = legacyMediaBucket();
  const to = bucket();
  if (started || !from || !to) return;
  started = true;
  setTimeout(async () => {
    try {
      const [src, dst] = await Promise.all([from.listAllKeys(), to.listAllKeys()]);
      const have = new Set(dst);
      const todo = src.filter((k) => !have.has(k) && !isPrivateKey(k));
      if (!todo.length) return;
      let ok = 0;
      for (const k of todo) if (await copyFromLegacy(k)) ok++;
      console.log(`[media-migrate] copied ${ok}/${todo.length} images to R2`);
    } catch (e) {
      console.error("[media-migrate]", e instanceof Error ? e.message : e);
    }
  }, 15_000).unref?.();
}
