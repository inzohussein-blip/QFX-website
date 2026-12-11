/**
 * بوابة لوحة الإدارة السرية: إن ضُبط ADMIN_GATE تختفي مسارات الفريق (404) عن أي متصفح
 * لم يفتح رابط الدخول السري مرة واحدة: /login?k=<ADMIN_GATE>
 */
export const GATE_COOKIE = "qfx_gate";
export const GATED = ["/admin", "/login", "/mfa", "/staff"];

export const isGatedPath = (path: string) => GATED.some((p) => path === p || path.startsWith(`${p}/`));

export async function gateToken(secret: string): Promise<string> {
  const data = new TextEncoder().encode(`qfx-admin-gate:${secret}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** مقارنة ثابتة الزمن لنصين بنفس الطول */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
