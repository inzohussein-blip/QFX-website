import assert from "node:assert/strict";
import { test } from "node:test";
import { marginUsd, pipValueUsd, positionSize, profitLoss } from "../lib/calc";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("pip value: EURUSD 1 lot = $10", () => near(pipValueUsd("EURUSD", 1, 1.08), 10));
test("pip value: USDJPY uses price", () => near(pipValueUsd("USDJPY", 1, 150), 1000 / 150));
test("pip value: gold 1 lot = $10 per 0.1", () => near(pipValueUsd("XAUUSD", 1, 2650), 10));
test("margin: EURUSD 1 lot 1:100", () => near(marginUsd("EURUSD", 1, 1.1, 100), 1100));
test("margin: USDJPY base USD", () => near(marginUsd("USDJPY", 1, 150, 100), 1000));
test("position size: $10k, 1%, 20 pips EURUSD = 0.5 lot", () => {
  const r = positionSize("EURUSD", 10_000, 1, 20, 1.08);
  near(r.riskUsd, 100);
  near(r.lots, 0.5);
});
test("profit: sell gold 0.1 lot 2650→2640 = +$100", () => {
  const r = profitLoss("XAUUSD", "sell", 0.1, 2650, 2640);
  near(r.pips, 100, 1e-6);
  near(r.usd, 100, 1e-6);
});
