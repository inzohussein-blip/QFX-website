import assert from "node:assert/strict";
import { test } from "node:test";
import { newsPushAllowed } from "./push";

test("news push modes", () => {
  const auto = (score: number) => ({ kind: "news", score });
  assert.equal(newsPushAllowed(auto(90), { push_mode: "important", push_min_score: 75 }), true);
  assert.equal(newsPushAllowed(auto(60), { push_mode: "important", push_min_score: 75 }), false);
  assert.equal(newsPushAllowed(auto(10), { push_mode: "each", push_min_score: 75 }), true);
  assert.equal(newsPushAllowed(auto(99), { push_mode: "digest", push_min_score: 75 }), false);
  assert.equal(newsPushAllowed(auto(99), { push_mode: "off", push_min_score: 75 }), false);
  // المنشورات اليدوية والملخص الأسبوعي تُرسل دائماً إلا في «بدون»
  assert.equal(newsPushAllowed({ kind: "manual", score: null }, { push_mode: "digest", push_min_score: 75 }), true);
  assert.equal(newsPushAllowed({ kind: "weekly" }, { push_mode: "off", push_min_score: 75 }), false);
  // بدون إعدادات: «المهمة فقط» بحد 75
  assert.equal(newsPushAllowed(auto(80)), true);
});
