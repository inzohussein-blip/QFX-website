import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isPaidActive } from "@qfx/shared";
import { getDb } from "@/lib/db";
import { randomToken, sha256 } from "./crypto";

/**
 * هوية العميل في تطبيق الويب: لا كلمة مرور — رمز سري يُحفظ على جهازه (كوكي httpOnly لمدة سنة)
 * ورقم ثابت QFX-xxxxx. كوكي ثانٍ مقروء (qfx_me) فيه الرقم والاسم فقط لعرض الواجهة بدون طلب للخادم.
 */
export const CLIENT_COOKIE = "qfx_client";
export const ME_COOKIE = "qfx_me";
const YEAR = 365 * 86_400;

export interface Client {
  id: string;
  public_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  telegram_username: string | null;
  plan: "free" | "paid";
  paid_until: string | null;
  paid: boolean;
  topics: string[];
  watchlist: string[];
  created_at: string;
}

/** كل كم ساعة يُحدَّث «آخر ظهور» للعميل — CLIENT_LAST_SEEN_HOURS (الافتراضي 24، بين 1 و 720) */
const LAST_SEEN_MS = Math.min(720, Math.max(1, Number(process.env.CLIENT_LAST_SEEN_HOURS) || 24)) * 3600_000;

const CLIENT_COLS = "id, public_id, full_name, email, phone, telegram_username, plan, paid_until, topics, watchlist, created_at";

/** العميل الحالي من رمز الجهاز (مرة واحدة لكل طلب) */
export const getClient = cache(async (): Promise<Client | null> => {
  const token = (await cookies()).get(CLIENT_COOKIE)?.value;
  const db = getDb();
  if (!db || !token || token.length < 20) return null;
  const { data: dev } = await db.from("client_devices").select("id, client_id, last_seen_at").eq("token_hash", sha256(token)).maybeSingle();
  if (!dev) return null;
  const { data } = await db.from("leads").select(CLIENT_COLS).eq("id", dev.client_id).maybeSingle();
  if (!data) return null;
  // تحديث «آخر ظهور» مرة كل LAST_SEEN_HOURS فقط (كتابة أقل)
  if (Date.now() - new Date(dev.last_seen_at).getTime() > LAST_SEEN_MS) {
    const now = new Date().toISOString();
    await db.from("client_devices").update({ last_seen_at: now }).eq("id", dev.id);
    await db.from("leads").update({ last_seen_at: now }).eq("id", data.id);
  }
  return { ...data, paid: isPaidActive(data.plan, data.paid_until) } as Client;
});

/** يربط هذا الجهاز بالعميل: رمز جديد + كوكي */
export async function attachDevice(client: { id: string; public_id: string; full_name: string }) {
  const db = getDb()!;
  const token = randomToken();
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  const { error } = await db.from("client_devices").insert({ client_id: client.id, token_hash: sha256(token), user_agent: ua });
  if (error) throw new Error(error.message);
  const jar = await cookies();
  const base = { secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: YEAR };
  jar.set(CLIENT_COOKIE, token, { ...base, httpOnly: true });
  jar.set(ME_COOKIE, encodeURIComponent(JSON.stringify({ id: client.public_id, n: client.full_name.split(" ")[0] })), { ...base, httpOnly: false });
}

/** خروج هذا الجهاز فقط */
export async function detachDevice() {
  const db = getDb();
  const jar = await cookies();
  const token = jar.get(CLIENT_COOKIE)?.value;
  if (db && token) await db.from("client_devices").delete().eq("token_hash", sha256(token));
  jar.delete(CLIENT_COOKIE);
  jar.delete(ME_COOKIE);
}

export const normalizePhone = (raw: string) => {
  // أرقام عربية → لاتينية، ثم إبقاء الأرقام و+ في البداية فقط
  const p = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[^\d+]/g, "")
    .replace(/(?!^)\+/g, "")
    .replace(/^00/, "+");
  return /^\+?\d{8,15}$/.test(p) ? p : null;
};
export const normalizeEmail = (raw: string) => {
  const e = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 160 ? e : null;
};
