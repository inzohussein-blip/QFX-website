"use server";

import { adminUrl } from "@/lib/admin-gate";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { cleanTopics, DEFAULT_TOPICS } from "@qfx/shared";
import { attachDevice, detachDevice, getClient, normalizeEmail, normalizePhone } from "@/lib/auth/client";
import { sha256 } from "@/lib/auth/crypto";
import { siteConfig } from "@/config/site";
import { pushToStaff } from "@/lib/admin/push";
import { callBot } from "@/lib/admin/bot-api";
import { getDb, rawSql } from "@/lib/db";
import { recoveryCodeEmail, sendEmail, welcomeEmail } from "@/lib/email";
import { allow, allowShared, hitShared } from "@/lib/rate-limit";
import { REF_COOKIE, sanitizeRef } from "@/lib/referral";
import { isPushEndpoint } from "@/lib/push-endpoint";

export interface ProfileState {
  ok: boolean;
  message: string;
  id?: string;
  step?: "code";
  /** القيم المُدخلة — تُعاد للنموذج بعد خطأ حتى لا يعيد العميل الكتابة */
  values?: Record<string, string>;
}

const clean = (v: FormDataEntryValue | null, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * تسجيل عميل جديد: الاسم + الهاتف + البريد → رقم ثابت QFX-xxxxx ويُربط هذا الجهاز فوراً.
 * إن كان الهاتف/البريد مسجلاً مسبقاً لا نربط الجهاز (حماية من انتحال الهوية) — يستعيد برمز البريد.
 */
export async function registerClient(prev: ProfileState, form: FormData): Promise<ProfileState> {
  const r = await doRegister(form);
  if (r.ok) return r;
  const values = Object.fromEntries(["full_name", "phone", "email", "telegram", "broker_account_id"].map((k) => [k, clean(form.get(k), 160)]));
  return { ...r, values: { ...values, topics: form.getAll("topics").join(",") } };
}

async function doRegister(form: FormData): Promise<ProfileState> {
  if (clean(form.get("website"))) return { ok: false, message: "تعذّر التسجيل" }; // فخ البوتات
  const startedAt = Number(form.get("t") || 0);
  if (startedAt && Date.now() - startedAt < 2500) return { ok: false, message: "تمهّل قليلاً ثم أعد المحاولة" };
  if (!(await allow("register", 4, 30 * 60_000))) return { ok: false, message: "طلبات كثيرة من نفس الجهاز — حاول لاحقاً" };

  const db = getDb();
  if (!db) return { ok: false, message: "التسجيل غير متاح في وضع المعاينة" };
  const full_name = clean(form.get("full_name"));
  const phone = normalizePhone(clean(form.get("phone"), 40));
  const email = normalizeEmail(clean(form.get("email"), 160));
  if (full_name.length < 2) return { ok: false, message: "اكتب اسمك" };
  if (!phone) return { ok: false, message: "رقم الهاتف غير صالح (مع رمز الدولة مثل ‎+964…)" };
  if (!email) return { ok: false, message: "البريد الإلكتروني غير صالح" };
  if (form.get("agree") !== "on") return { ok: false, message: "يلزم الموافقة على الشروط وإفصاح المخاطر" };
  const picked = cleanTopics(form.getAll("topics"));

  const [{ data: byEmail }, { data: byPhone }] = await Promise.all([
    db.from("leads").select("id").eq("email", email).limit(1),
    db.from("leads").select("id").eq("phone", phone).limit(1),
  ]);
  if (byEmail?.length || byPhone?.length) {
    return { ok: false, message: "هذا الهاتف أو البريد مسجّل مسبقاً — استخدم «استعادة رقمي» بالأسفل لربط هذا الجهاز." };
  }

  const source = sanitizeRef(clean(form.get("ref"), 64)) ?? sanitizeRef((await cookies()).get(REF_COOKIE)?.value) ?? "website";
  const { data, error } = await db
    .from("leads")
    .insert({
      full_name,
      phone,
      email,
      telegram_username: clean(form.get("telegram"), 64).replace(/^@/, "") || null,
      broker_account_id: clean(form.get("broker_account_id"), 64) || null,
      topics: picked.length ? picked : DEFAULT_TOPICS,
      referral_source: source,
    })
    .select("id, public_id, full_name")
    .single();
  if (error || !data) {
    console.error("[register]", error?.message);
    return { ok: false, message: error?.code === "23505" ? "مسجّل مسبقاً — استخدم الاستعادة" : "تعذّر التسجيل، حاول مرة أخرى" };
  }
  await attachDevice(data);
  after(async () => {
    await pushToStaff("👤 عميل جديد", `${full_name} — ${data.public_id}`, "/admin/crm").catch(() => 0);
    // تنبيه فوري للمدراء على تيليجرام بالبيانات الأساسية (المصدر يساعد على معرفة القناة التسويقية)
    const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const lines = [
      `👤 <b>عميل جديد</b> — <code>${data.public_id}</code>`,
      `الاسم: ${esc(full_name)}`,
      phone ? `الهاتف: <code>${esc(phone)}</code>` : "",
      email ? `البريد: ${esc(email)}` : "",
      form.get("telegram") ? `تيليجرام: @${esc(clean(form.get("telegram"), 64).replace(/^@/, ""))}` : "",
      `المصدر: ${esc(String(source))}`,
      adminUrl("/admin/crm", siteConfig.url),
    ];
    await callBot("/notify/admins", "POST", { html: lines.filter(Boolean).join("\n") }, 10_000).catch(() => undefined);
    await sendEmail(email, `رقمك في QFX: ${data.public_id}`, welcomeEmail(full_name, data.public_id));
  });
  revalidatePath("/account");
  return { ok: true, message: `أهلاً ${full_name.split(" ")[0]}! رقمك الثابت`, id: data.public_id };
}

/** استعادة الرقم على جهاز جديد — الخطوة 1: رمز من 6 أرقام للبريد المسجّل */
export async function requestRecovery(_: ProfileState, form: FormData): Promise<ProfileState> {
  const db = getDb();
  if (!db) return { ok: false, message: "غير متاح في وضع المعاينة" };
  const email = normalizeEmail(clean(form.get("email"), 160));
  if (!email) return { ok: false, message: "البريد غير صالح" };
  if (!(await allowShared("recover", 5, 30 * 60_000)) || !(await hitShared(`recover:${email}`, 3, 60 * 60_000))) {
    return { ok: false, message: "طلبات كثيرة — حاول بعد ساعة" };
  }
  const { data } = await db.from("leads").select("id, full_name").eq("email", email).maybeSingle();
  if (data) {
    // رمز عشوائي آمن وموزّع بالتساوي (100000–999999)
    const code = String(randomInt(100000, 1000000));
    await db
      .from("leads")
      .update({ recovery_hash: sha256(`code:${data.id}:${code}`), recovery_expires: new Date(Date.now() + 15 * 60_000).toISOString(), recovery_tries: 0 })
      .eq("id", data.id);
    await sendEmail(email, `رمز الاستعادة: ${code}`, recoveryCodeEmail(data.full_name, code));
  }
  // نفس الرد دائماً (لا نكشف هل البريد مسجّل)
  return { ok: true, step: "code", message: "إذا كان البريد مسجّلاً فسيصلك رمز من 6 أرقام خلال دقيقة (صالح 15 دقيقة)." };
}

/** الخطوة 2: التحقق من الرمز وربط الجهاز */
export async function verifyRecovery(_: ProfileState, form: FormData): Promise<ProfileState> {
  const db = getDb();
  if (!db) return { ok: false, message: "غير متاح" };
  const email = normalizeEmail(clean(form.get("email"), 160));
  const code = clean(form.get("code"), 10).replace(/\D/g, "");
  if (!email || code.length !== 6) return { ok: false, step: "code", message: "اكتب الرمز المكوّن من 6 أرقام" };
  // نحجز المحاولة أولاً بتحديث ذرّي (5 محاولات لكل رمز) — لا سباق بين طلبات متزامنة
  const sql = rawSql();
  const rows = sql
    ? await sql.unsafe(
        `update leads set recovery_tries = coalesce(recovery_tries, 0) + 1
         where email = $1 and recovery_hash is not null and recovery_expires > now() and coalesce(recovery_tries, 0) < 5
         returning id, public_id, full_name, recovery_hash`,
        [email],
      )
    : [];
  const data = rows[0] as unknown as { id: string; public_id: string; full_name: string; recovery_hash: string } | undefined;
  if (!data || data.recovery_hash !== sha256(`code:${data.id}:${code}`)) {
    return { ok: false, step: "code", message: "الرمز غير صحيح أو انتهت صلاحيته" };
  }
  await db.from("leads").update({ recovery_hash: null, recovery_expires: null, recovery_tries: 0 }).eq("id", data.id);
  await attachDevice(data);
  revalidatePath("/account");
  return { ok: true, message: "تم ربط هذا الجهاز برقمك", id: data.public_id };
}

export async function logoutDevice() {
  await detachDevice();
  revalidatePath("/account");
}

/** المواضيع التي يريد العميل إشعاراتها */
export async function saveTopicsAction(topics: string[]): Promise<ProfileState> {
  const c = await getClient();
  if (!c) return { ok: false, message: "سجّل أولاً" };
  await getDb()!.from("leads").update({ topics: cleanTopics(topics) }).eq("id", c.id);
  return { ok: true, message: "تم الحفظ ✅" };
}

export async function updateProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const c = await getClient();
  if (!c) return { ok: false, message: "سجّل أولاً" };
  const full_name = clean(form.get("full_name"));
  const telegram_username = clean(form.get("telegram_username"), 64).replace(/^@/, "") || null;
  if (full_name.length < 2) return { ok: false, message: "الاسم قصير" };
  if (telegram_username && !/^[A-Za-z0-9_]{4,64}$/.test(telegram_username)) return { ok: false, message: "معرّف تيليجرام غير صالح" };
  await getDb()!.from("leads").update({ full_name, telegram_username }).eq("id", c.id);
  revalidatePath("/account");
  return { ok: true, message: "تم الحفظ ✅" };
}

const SYMBOL_RE = /^[A-Z0-9]{3,12}$/;

/** مزامنة قائمة المتابعة مع رقم العميل (تبقى محفوظة على الجهاز أيضاً) */
export async function syncWatchlistAction(list: string[]): Promise<string[] | null> {
  const c = await getClient();
  if (!c) return null;
  const cleanList = [...new Set(list.map((s) => String(s).toUpperCase()).filter((s) => SYMBOL_RE.test(s)))].slice(0, 30);
  await getDb()!.from("leads").update({ watchlist: cleanList }).eq("id", c.id);
  return cleanList;
}

export async function createMemberAlertAction(_: ProfileState, form: FormData): Promise<ProfileState> {
  const c = await getClient();
  if (!c) return { ok: false, message: "سجّل أولاً للحصول على رقمك" };
  const symbol = String(form.get("symbol") ?? "").toUpperCase();
  const direction = form.get("direction") === "below" ? "below" : "above";
  const price = Number(String(form.get("price") ?? "").replace(",", "."));
  if (!SYMBOL_RE.test(symbol)) return { ok: false, message: "اختر الرمز" };
  if (!(price > 0)) return { ok: false, message: "السعر غير صالح" };
  const { error } = await getDb()!.from("member_alerts").insert({ client_id: c.id, symbol, direction, price });
  if (error) return { ok: false, message: error.message.includes("10") ? "الحد الأقصى 10 تنبيهات نشطة" : "تعذّر الحفظ" };
  revalidatePath("/account");
  return { ok: true, message: "تمت إضافة التنبيه — فعّل الإشعارات ليصلك على جهازك" };
}

export async function deleteMemberAlertAction(id: string): Promise<void> {
  const c = await getClient();
  if (!c || !/^[0-9a-f-]{36}$/.test(id)) return;
  await getDb()!.from("member_alerts").delete().eq("id", id).eq("client_id", c.id);
  revalidatePath("/account");
}

export async function saveMemberPushAction(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, ua: string): Promise<ProfileState> {
  const c = await getClient();
  if (!c) return { ok: false, message: "سجّل أولاً للحصول على رقمك" };
  if (!isPushEndpoint(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false, message: "اشتراك غير صالح" };
  const db = getDb()!;
  await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await db.from("push_subscriptions").insert({
    client_id: c.id,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: ua.slice(0, 200),
    scope: "member",
  });
  return error ? { ok: false, message: "تعذّر التفعيل" } : { ok: true, message: "الإشعارات مفعّلة على هذا الجهاز ✅" };
}
