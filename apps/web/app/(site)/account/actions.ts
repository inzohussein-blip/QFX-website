"use server";

import { revalidatePath } from "next/cache";
import { getAuthClient } from "@/lib/supabase/server";

export interface ProfileState {
  ok: boolean;
  message: string;
}

export async function updateProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const supabase = await getAuthClient();
  const user = (await supabase?.auth.getUser())?.data.user;
  if (!supabase || !user) return { ok: false, message: "يرجى تسجيل الدخول" };

  const full_name = String(form.get("full_name") ?? "").trim().slice(0, 120) || null;
  const telegram_username =
    String(form.get("telegram_username") ?? "")
      .trim()
      .replace(/^@/, "")
      .slice(0, 64) || null;
  if (telegram_username && !/^[A-Za-z0-9_]{4,64}$/.test(telegram_username)) {
    return { ok: false, message: "معرّف تيليجرام غير صالح" };
  }

  // RLS + صلاحيات الأعمدة تسمح للعضو بتعديل هذين الحقلين فقط
  const { error } = await supabase.from("profiles").update({ full_name, telegram_username }).eq("id", user.id);
  if (error) {
    console.error("[account] update", error.message);
    return { ok: false, message: "تعذّر الحفظ" };
  }
  revalidatePath("/account");
  return { ok: true, message: "تم الحفظ ✅" };
}

const SYMBOL_RE = /^[A-Z0-9]{3,12}$/;

async function member() {
  const supabase = await getAuthClient();
  const user = (await supabase?.auth.getUser())?.data.user;
  return supabase && user ? { supabase, user } : null;
}

/** مزامنة قائمة المتابعة (تُستدعى فقط إذا كان الزائر مسجّلاً — يُفحص في المتصفح أولاً) */
export async function syncWatchlistAction(list: string[]): Promise<string[] | null> {
  const m = await member();
  if (!m) return null;
  const clean = [...new Set(list.map((s) => String(s).toUpperCase()).filter((s) => SYMBOL_RE.test(s)))].slice(0, 30);
  await m.supabase.from("profiles").update({ watchlist: clean }).eq("id", m.user.id);
  return clean;
}

export async function createMemberAlertAction(_: ProfileState, form: FormData): Promise<ProfileState> {
  const m = await member();
  if (!m) return { ok: false, message: "يرجى تسجيل الدخول" };
  const symbol = String(form.get("symbol") ?? "").toUpperCase();
  const direction = form.get("direction") === "below" ? "below" : "above";
  const price = Number(String(form.get("price") ?? "").replace(",", "."));
  if (!SYMBOL_RE.test(symbol)) return { ok: false, message: "اختر الرمز" };
  if (!(price > 0)) return { ok: false, message: "السعر غير صالح" };
  const { error } = await m.supabase.from("member_alerts").insert({ profile_id: m.user.id, symbol, direction, price });
  if (error) return { ok: false, message: error.message.includes("10") ? "الحد الأقصى 10 تنبيهات نشطة" : "تعذّر الحفظ" };
  revalidatePath("/account");
  return { ok: true, message: "تمت إضافة التنبيه — فعّل الإشعارات ليصلك على جهازك" };
}

export async function deleteMemberAlertAction(id: string): Promise<void> {
  const m = await member();
  if (!m) return;
  await m.supabase.from("member_alerts").delete().eq("id", id).eq("profile_id", m.user.id);
  revalidatePath("/account");
}

export async function saveMemberPushAction(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, ua: string): Promise<ProfileState> {
  const m = await member();
  if (!m) return { ok: false, message: "يرجى تسجيل الدخول" };
  if (!/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false, message: "اشتراك غير صالح" };
  await m.supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await m.supabase.from("push_subscriptions").insert({
    profile_id: m.user.id,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: ua.slice(0, 200),
    scope: "member",
  });
  return error ? { ok: false, message: "تعذّر التفعيل" } : { ok: true, message: "الإشعارات مفعّلة على هذا الجهاز ✅" };
}
