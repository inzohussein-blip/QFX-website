import assert from "node:assert/strict";
import { test } from "node:test";
import { retry } from "./retry";

const noSleep = async () => {};

test("retry succeeds after transient failures", async () => {
  let calls = 0;
  const seen: number[] = [];
  const r = await retry(async () => {
    calls++;
    if (calls < 3) throw new Error("network");
    return "ok";
  }, [5000, 30000], (a) => seen.push(a), noSleep);
  assert.equal(r, "ok");
  assert.equal(calls, 3);
  assert.deepEqual(seen, [1, 2]);
});

test("retry gives up after the last delay and rethrows", async () => {
  let calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new Error("down"); }, [1, 1], undefined, noSleep), /down/);
  assert.equal(calls, 3);
});
