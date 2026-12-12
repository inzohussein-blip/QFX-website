import { test } from "node:test";
import assert from "node:assert/strict";
import { gateToken, isGatedPath, sameText } from "../lib/admin-gate";

test("gated paths", () => {
  for (const p of ["/admin", "/admin/crm", "/login", "/mfa", "/staff/security"]) assert.ok(isGatedPath(p), p);
  for (const p of ["/", "/account", "/administrator", "/loginx", "/signals"]) assert.ok(!isGatedPath(p), p);
});

test("token is stable and secret-specific", async () => {
  const a = await gateToken("one");
  assert.equal(a, await gateToken("one"));
  assert.notEqual(a, await gateToken("two"));
  assert.ok(sameText(a, a));
  assert.ok(!sameText(a, a.slice(1)));
});

test("separate admin host routing", async () => {
  const { routeForHost } = await import("../lib/admin-gate");
  const P = "qfxweb-production.up.railway.app";
  assert.equal(routeForHost("qfx-group.com", "/admin", null), "pass");
  assert.equal(routeForHost("qfx-group.com", "/admin/crm", P), "not-found");
  assert.equal(routeForHost("www.qfx-group.com", "/login", P), "not-found");
  assert.equal(routeForHost("qfx-group.com", "/signals", P), "pass");
  assert.equal(routeForHost(`${P}:443`, "/", P), "to-admin");
  assert.equal(routeForHost(P, "/admin/crm", P), "pass");
  assert.equal(routeForHost(P, "/login", P), "pass");
  assert.equal(routeForHost(P, "/signals", P), "pass");
});
