import assert from "node:assert/strict";
import { test } from "node:test";
import { surprise } from "../services/calendar";
import { numberOf } from "./fetch";

test("numberOf and surprise", () => {
  assert.equal(numberOf("210K"), 210_000);
  assert.equal(numberOf("-0.3%"), -0.3);
  assert.equal(surprise("0.5%", "0.3%")?.label, "⬆️ أعلى من المتوقع — 💥 مفاجأة كبيرة");
  assert.equal(surprise("0.30%", "0.3%"), null);
  assert.equal(surprise("190K", "200K")?.higher, false);
});
