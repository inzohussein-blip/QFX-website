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

/**
 * بوابة مستقلة: إن ضُبط ADMIN_HOST (مثل panel.qfx-group.com) تعيش اللوحة على ذلك النطاق فقط،
 * وتعطي مساراتها 404 على الموقع العام، وتحوَّل الصفحات العامة من نطاق اللوحة إلى الموقع.
 */
const normHost = (h: string | null | undefined) => (h ?? "").split(":")[0].trim().toLowerCase();

export const adminHost = () => normHost(process.env.ADMIN_HOST) || null;

/** مسارات مشتركة تعمل على النطاقين (واجهات برمجية وملفات) */
export const isSharedPath = (path: string) =>
  path.startsWith("/api/") || path === "/api" || path.startsWith("/_next/") || path.startsWith("/media/") || /\.[a-z0-9]+$/i.test(path);

export type HostRoute = "pass" | "not-found" | "to-admin" | "to-site";

export function routeForHost(host: string | null, path: string, panel: string | null): HostRoute {
  if (!panel) return "pass";
  const onPanel = normHost(host) === panel;
  if (!onPanel) return isGatedPath(path) ? "not-found" : "pass";
  if (path === "/") return "to-admin";
  if (isGatedPath(path) || isSharedPath(path)) return "pass";
  return "to-site";
}

/** نطاق كوكي الفريق: النطاق الأب للوحة ليعمل التعديل المباشر على الموقع (panel.x.com → x.com) */
export function staffCookieDomain(panel: string | null): string | undefined {
  if (!panel) return undefined;
  const parts = panel.split(".");
  return parts.length >= 3 ? parts.slice(1).join(".") : undefined;
}

/** رابط مطلق لصفحة في اللوحة */
export function adminUrl(path: string, siteUrl: string): string {
  const panel = adminHost();
  return panel ? `https://${panel}${path}` : `${siteUrl}${path}`;
}
