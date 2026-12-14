import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isScanner } from "../lib/bots";
import { isClientAbort } from "../lib/quiet-aborts";

const browser = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

describe("isScanner", () => {
  it("blocks probe paths seen in the Railway logs", () => {
    for (const p of ["/.env", "/lab/.env", "/api/v1/.env", "/.git/config", "/phpinfo.php", "/admin/phpinfo.php", "/phpinfo", "/wp-login.php", "/wp-includes/js/jquery/jquery.js", "/xmlrpc.php", "/_profiler/phpinfo", "/_environment", "/webroot/index.php/_environment", "/config.yml", "/backup.sql", "/.DS_Store"]) {
      assert.equal(isScanner(browser, p), true, p);
    }
  });
  it("blocks known scanner user agents on any path", () => {
    for (const ua of ["TLM-Audit-Scanner/1.0", "Mozilla/5.0 (compatible; Nuclei - Open-source project)", "sqlmap/1.8", "Mozilla/5.0 zgrab/0.x"]) {
      assert.equal(isScanner(ua, "/"), true, ua);
    }
  });
  it("lets the site's real pages and files through", () => {
    for (const p of ["/", "/signals", "/markets/XAUUSD", "/admin", "/admin/analytics", "/login", "/api/health", "/.well-known/security.txt", "/.well-known/assetlinks.json", "/robots.txt", "/sitemap.xml", "/llms.txt", "/sw.js", "/offline.html", "/fonts.css", "/manifest.webmanifest", "/icon-192.png", "/media/a.webp", "/articles/info-about-gold"]) {
      assert.equal(isScanner(browser, p), false, p);
    }
    assert.equal(isScanner(null, "/"), false);
    assert.equal(isScanner("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "/"), false);
  });
});

describe("isClientAbort", () => {
  it("matches the request-aborted error only", () => {
    const e = Object.assign(new Error("aborted"), { code: "ECONNRESET" });
    assert.equal(isClientAbort(e), true);
    assert.equal(isClientAbort(Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" })), false);
    assert.equal(isClientAbort(new Error("database down")), false);
    assert.equal(isClientAbort("aborted"), false);
  });
});

it("push endpoints are limited to known push services", async () => {
  const { isPushEndpoint } = await import("../lib/push-endpoint");
  assert.equal(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x"), true);
  assert.equal(isPushEndpoint("https://web.push.apple.com/QK"), true);
  assert.equal(isPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x"), true);
  assert.equal(isPushEndpoint("https://169.254.169.254/latest"), false);
  assert.equal(isPushEndpoint("https://postgres.railway.internal/"), false);
  assert.equal(isPushEndpoint("https://fcm.googleapis.com.evil.com/x"), false);
  assert.equal(isPushEndpoint("http://fcm.googleapis.com/x"), false);
  assert.equal(isPushEndpoint("https://fcm.googleapis.com:8443/x"), false);
});
