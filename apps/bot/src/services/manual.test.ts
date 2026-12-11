import assert from "node:assert/strict";
import { test } from "node:test";
import { nextLocal, parseManual } from "./manual";

const now = new Date("2026-03-10T12:00:00Z"); // 15:00 بالرياض

test("parseManual ignores ordinary messages", () => {
  assert.equal(parseManual("مرحبا", "Asia/Riyadh", now), null);
  assert.equal(parseManual("", "Asia/Riyadh", now), null);
});

test("parseManual posts now or schedules for the next local time", () => {
  const a = parseManual("نشر", "Asia/Riyadh", now);
  assert.deepEqual(a, { analysis: false, body: "", at: null });
  const b = parseManual("تحليل XAUUSD @18:30\nشراء من 2380", "Asia/Riyadh", now) as { analysis: boolean; body: string; at: Date };
  assert.equal(b.analysis, true);
  assert.equal(b.body, "📊 تحليل XAUUSD\n\nشراء من 2380");
  assert.equal(b.at.toISOString(), "2026-03-10T15:30:00.000Z");
  const c = parseManual("نشر @١٠:٠٠\nنص", "Asia/Riyadh", now) as { at: Date };
  assert.equal(c.at.toISOString(), "2026-03-11T07:00:00.000Z"); // فات اليوم → غداً
  assert.deepEqual(parseManual("نشر @25:00", "Asia/Riyadh", now), { error: "الوقت غير صحيح. اكتبه هكذا: @18:30" });
});

test("nextLocal handles zones behind UTC", () => {
  assert.equal(nextLocal(9, 0, "America/New_York", now).toISOString(), "2026-03-10T13:00:00.000Z");
});
