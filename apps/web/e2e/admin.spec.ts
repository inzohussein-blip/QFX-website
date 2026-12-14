import { expect, test } from "./fixtures";

// بدون Supabase تعمل لوحة الإدارة في «وضع المعاينة» ببيانات توضيحية
const ADMIN_PAGES: [string, RegExp][] = [
  ["/admin", /نظرة عامة/],
  ["/admin/signals", /التوصيات/],
  ["/admin/settings", /الإعدادات/],
  ["/admin/site", /محتوى الموقع/],
  ["/admin/compose", /منشور/],
  ["/admin/calendar", /تقويم/],
  ["/admin/mt5", /MT5/],
  ["/admin/system", /صحة النظام/],
  ["/admin/analytics", /التحليلات/],
];

for (const [path, title] of ADMIN_PAGES) {
  test(`admin ${path} renders in preview mode`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toHaveText(title);
  });
}

test("command palette opens with Ctrl+K and navigates", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.locator("h1").first()).toHaveText(/نظرة عامة/);
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "بحث سريع" });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder("اكتب اسم صفحة أو إجراء...").fill("صحة النظام");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/system/);
});

test("live page editor shows its toolbar in preview mode", async ({ page }) => {
  await page.goto("/?edit=1");
  await expect(page.getByRole("button", { name: "حفظ ونشر" })).toBeVisible();
});

test("system page shows site settings and price sources", async ({ page }) => {
  await page.goto("/admin/system");
  await expect(page.getByRole("heading", { name: "إعدادات الموقع" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /مصادر الأسعار/ })).toBeVisible();
  await expect(page.getByText("رابط الإحالة لدى الوسيط")).toBeVisible();
});

test("overview warns about missing launch settings", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByText(/إعدادات ناقصة قبل الإطلاق/)).toBeVisible();
});

test("analytics page merges performance, funnel and links as tabs", async ({ page }) => {
  await page.goto("/admin/analytics");
  const tabs = page.getByRole("navigation", { name: "أقسام التحليلات" });
  for (const t of ["أداء الأقسام", "مسار التحويل", "الروابط والنقرات"]) await expect(tabs.getByRole("link", { name: t })).toBeVisible();
  await tabs.getByRole("link", { name: "مسار التحويل" }).click();
  await expect(page).toHaveURL(/tab=funnel/);
  await expect(page.locator("h1", { hasText: "مسار التحويل" }).first()).toBeAttached();
});

test("old admin URLs redirect to their new place", async ({ page }) => {
  await page.goto("/admin/links");
  await expect(page).toHaveURL(/\/admin\/analytics\?tab=links/);
  await page.goto("/admin/flow-map");
  await expect(page).toHaveURL(/\/admin\/flow$/);
});

test("sidebar lists every section like the fx-partners panel, with one link per page group", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "قائمة اللوحة" }).first();
  for (const g of ["الرئيسية", "السوق", "التداول", "النشر", "الموقع والعملاء", "الإدارة"]) await expect(nav.getByRole("button", { name: g })).toBeVisible();
  // صحة النظام وسجل النشاط والنسخ والفريق صارت رابطاً واحداً «الإدارة» بتبويبات فوق الصفحة
  await nav.getByRole("link", { name: "الإدارة", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/system/);
  const tabs = page.getByRole("navigation", { name: "أقسام الصفحة" });
  await tabs.getByRole("link", { name: "سجل النشاط" }).click();
  await expect(page).toHaveURL(/\/admin\/activity/);
  await expect(tabs.getByRole("link", { name: "سجل النشاط" })).toHaveAttribute("aria-current", "page");
});

test("settings search keeps only matching sections", async ({ page }) => {
  await page.goto("/admin/settings");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder(/ابحث بالإعدادات/).fill("TradingView");
  await expect(page.locator("#tradingview")).toBeVisible();
  await expect(page.locator("#greetings")).toBeHidden();
  await page.getByRole("button", { name: "مسح البحث" }).click();
  await expect(page.locator("#greetings")).toBeVisible();
});
