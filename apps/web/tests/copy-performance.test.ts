import assert from "node:assert/strict";
import { test } from "node:test";
import { computeCopyGrowth } from "../lib/copy-performance";

const sig = (realized: { at: string; profit: number; bal: number | null }[]) => ({ meta: { realized } });

test("النمو مركّب ولا يتأثر بحجم الرصيد (إيداع بين الصفقات)", () => {
  const g = computeCopyGrowth([
    sig([{ at: "2026-01-05T10:00:00Z", profit: 100, bal: 1000 }]), // +10%
    sig([{ at: "2026-02-03T10:00:00Z", profit: 500, bal: 5000 }]), // +10% بعد إيداع
  ]);
  assert.equal(g.trades, 2);
  assert.equal(g.growth, 21);
  assert.equal(g.monthly.length, 2);
  assert.equal(g.monthly[0].month, "2026-02");
  assert.equal(g.profitableMonths, 2);
  assert.equal(g.maxDrawdown, 0);
});

test("أقصى تراجع من القمة، والصفقات بلا رصيد تُتجاهل", () => {
  const g = computeCopyGrowth([
    sig([
      { at: "2026-01-01T00:00:00Z", profit: 100, bal: 1000 },
      { at: "2026-01-02T00:00:00Z", profit: -220, bal: 1100 },
      { at: "2026-01-03T00:00:00Z", profit: 50, bal: null },
    ]),
  ]);
  assert.equal(g.trades, 2);
  assert.equal(g.maxDrawdown, 20);
  assert.equal(g.growth, -12);
  assert.equal(g.curve.length, 2);
});

test("بدون صفقات", () => {
  const g = computeCopyGrowth([{ meta: null }]);
  assert.equal(g.trades, 0);
  assert.equal(g.growth, 0);
  assert.equal(g.first, null);
});
