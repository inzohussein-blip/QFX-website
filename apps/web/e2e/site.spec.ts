import { dismissConsent, expect, test } from "./fixtures";

const PAGES = [
  "/",
  "/markets",
  "/markets/xauusd",
  "/signals",
  "/feed",
  "/performance",
  "/how-it-works",
  "/blog",
  "/login",
  "/privacy",
  "/terms",
  "/cookies",
  "/risk",
];

for (const path of PAGES) {
  test(`page ${path} renders in Arabic RTL with a heading`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page).toHaveTitle(/QFX/);
  });
}

test("unknown page returns 404", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
});

test("consent choice hides the banner and survives a reload", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("region", { name: "موافقة الكوكيز" });
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: /^(رفض|الضرورية فقط)$/ }).locator("visible=true").click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(banner).toBeHidden();
});

test("client sign-up form submits and reports preview mode", async ({ page }) => {
  await page.goto("/");
  await dismissConsent(page);
  const form = page.locator("form").filter({ has: page.locator("#full_name") });
  await form.scrollIntoViewIfNeeded();
  await form.locator("#full_name").fill("مختبر آلي");
  await form.locator("#phone").fill("+9647700000000");
  await form.locator("#email").fill("e2e@example.com");
  await form.locator('input[name="agree"]').check();
  await page.waitForTimeout(2700); // حماية الإرسال الآلي: النموذج يرفض ما يُرسل خلال أقل من 2.5 ثانية
  await form.getByRole("button", { name: "احصل على رقمك المجاني" }).click();
  // بدون قاعدة بيانات لا يُحفظ شيء — الرسالة توضّح ذلك بدل الادعاء بالنجاح
  await expect(form.getByText("التسجيل غير متاح في وضع المعاينة")).toBeVisible();
});

test("market page draws a chart", async ({ page }) => {
  await page.goto("/markets/xauusd");
  await dismissConsent(page);
  await expect(page.locator("canvas").first()).toBeVisible();
});

test("theme preview via ?theme= applies to the page", async ({ page }) => {
  await page.goto("/?theme=neon");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "neon");
  await page.goto("/?theme=reset");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "neon");
});

test("SEO endpoints respond", async ({ request }) => {
  for (const path of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/api/health/seo"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/markets/");
});

test("app manifest and offline page are served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  const m = await res.json();
  expect(m.display).toBe("standalone");
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect((await request.get("/offline.html")).status()).toBe(200);
  expect((await request.get("/icon-512.png")).status()).toBe(200);
});

test("quotes API returns a well-formed list", async ({ request }) => {
  const res = await request.get("/api/quotes");
  expect(res.status()).toBe(200);
  const { quotes } = await res.json();
  expect(Array.isArray(quotes)).toBe(true);
  for (const q of quotes) {
    expect(typeof q.symbol).toBe("string");
    expect(q.last).toBeGreaterThan(0);
  }
});

test("cookie banner is server-rendered and hidden before JavaScript for returning visitors", async ({ browser, baseURL }) => {
  // بدون JavaScript: الشريط موجود في HTML من الخادم ويظهر للزائر الجديد
  const fresh = await browser.newContext({ javaScriptEnabled: false, locale: "ar" });
  const p1 = await fresh.newPage();
  await p1.goto(baseURL + "/");
  await expect(p1.getByRole("region", { name: "موافقة الكوكيز" })).toBeVisible();
  await fresh.close();

  // زائر سبق أن اختار: يُخفى قبل الرسم بالسكربت المضمّن (حتى مع تعطيل تحميل باقي JavaScript نختبر عبر إضافة الكوكي)
  const back = await browser.newContext({ locale: "ar" });
  await back.addCookies([{ name: "qfx_consent", value: "0-0-0", url: baseURL! }]);
  const p2 = await back.newPage();
  await p2.goto(baseURL + "/");
  await expect(p2.locator("html")).toHaveAttribute("data-consent-answered", "");
  await expect(p2.getByRole("region", { name: "موافقة الكوكيز" })).toHaveCount(0);
  await back.close();
});

test("price health endpoint reports every market", async ({ request }) => {
  const res = await request.get("/api/health/prices");
  expect([200, 503]).toContain(res.status());
  const body = await res.json();
  expect(body.total).toBeGreaterThan(5);
  expect(body.markets).toHaveLength(body.total);
  expect(body.ok).toBe(res.status() === 200);
});

test("no broken Telegram links when the channel is not configured", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a[href="https://t.me/"]')).toHaveCount(0);
});
