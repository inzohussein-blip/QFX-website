import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LAYOUT, layoutKey, normalizeLayout } from "../lib/admin/dashboard-layout";

test("normalizeLayout keeps order, drops junk and appends new widgets", () => {
  const out = normalizeLayout([{ id: "recent", size: "f", hidden: false }, { id: "nope", size: "s" }, { id: "recent", size: "s" }, { id: "kpis", size: "zz", hidden: 1 }]);
  assert.equal(out[0].id, "recent");
  assert.equal(out[0].size, "f");
  assert.equal(out[1].id, "kpis");
  assert.equal(out[1].size, "f"); // الحجم غير الصحيح يرجع للافتراضي
  assert.equal(out[1].hidden, true);
  assert.equal(out.length, DEFAULT_LAYOUT.length);
  assert.deepEqual(normalizeLayout(null), DEFAULT_LAYOUT);
});

test("layoutKey fits the settings key format", () => {
  assert.match(layoutKey("3f2b6c1e-AAAA-4bcd-9e00-1234567890ab"), /^[a-z0-9_.]{2,64}$/);
});
