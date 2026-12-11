// عامل الخدمة: تطبيق QFX (PWA) + إشعارات + كاش على جهاز الزائر (أقل طلبات للخادم)
const OFFLINE_CACHE = "qfx-offline-v3";
const DATA_CACHE = "qfx-data-v1";
const STATIC_CACHE = "qfx-static-v2";
const PAGES_CACHE = "qfx-pages-v2";
const OFFLINE_URL = "/offline.html";
const KEEP = [OFFLINE_CACHE, STATIC_CACHE, PAGES_CACHE, DATA_CACHE];
const MAX_PAGES = 30;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE).then((c) => c.addAll([OFFLINE_URL, "/icon-192.png"])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("qfx-") && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ملفات لا تتغيّر أبداً (أسماؤها فيها بصمة المحتوى): تُقرأ من الجهاز مباشرة بلا أي طلب للخادم
const isImmutable = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || /^\/(icon[\w-]*|apple-touch-icon)\.(png|svg)$/.test(url.pathname));

// صفحات عامة نحفظ آخر نسخة منها لعرضها عند انقطاع الإنترنت (لا الحساب ولا اللوحة)
const isPublicPage = (url) => url.origin === self.location.origin && !/^\/(admin|account|login|mfa|claim|staff|api|go|r|media)(\/|$)/.test(url.pathname);

async function trimPages() {
  const c = await caches.open(PAGES_CACHE);
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await c.delete(k);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (isImmutable(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // آخر التوصيات: من الشبكة دائماً، ونحفظ آخر نسخة لصفحة «لا يوجد اتصال»
  if (url.origin === self.location.origin && url.pathname === "/api/live/signals") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            event.waitUntil(caches.open(DATA_CACHE).then((c) => c.put("/api/live/signals", copy)));
          }
          return res;
        })
        .catch(async () => (await caches.match("/api/live/signals")) || Response.error()),
    );
    return;
  }

  // الصفحات من الشبكة دائماً (أسعار وتوصيات حية)؛ عند الانقطاع: آخر نسخة محفوظة ثم صفحة «لا يوجد اتصال»
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && isPublicPage(url)) {
            const copy = res.clone();
            event.waitUntil(caches.open(PAGES_CACHE).then((c) => c.put(req, copy)).then(trimPages));
          }
          return res;
        })
        .catch(async () => (isPublicPage(url) && (await caches.match(req))) || caches.match(OFFLINE_URL)),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "QFX", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "QFX", {
      body: data.body || "",
      dir: "rtl",
      lang: "ar",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || undefined,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const same = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (same && "focus" in same) {
        same.navigate(url);
        return same.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
