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
