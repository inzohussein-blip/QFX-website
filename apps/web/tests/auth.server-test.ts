import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, newTotpSecret, sign, totpAt, unsign, verifyPassword, verifyTotp } from "@/lib/auth/crypto";
import { normalizeEmail, normalizePhone } from "@/lib/auth/client";

test("password hash round-trip and rejection", async () => {
  const h = await hashPassword("correct horse battery");
  assert.match(h, /^scrypt\$16384\$/);
  assert.equal(await verifyPassword("correct horse battery", h), true);
  assert.equal(await verifyPassword("wrong", h), false);
  assert.equal(await verifyPassword("x", null), false);
});

test("TOTP matches RFC 6238 vector (SHA1)", () => {
  // السر "12345678901234567890" بترميز Base32
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totpAt(secret, Math.floor(59 / 30)), "287082");
  assert.equal(totpAt(secret, Math.floor(1111111109 / 30)), "081804");
  assert.equal(verifyTotp(secret, "081804", 1111111109 * 1000), true);
  assert.equal(verifyTotp(secret, "000000", 1111111109 * 1000), false);
  assert.equal(newTotpSecret().length, 32);
});

test("signed cookie rejects tampering", () => {
  const v = sign({ uid: "a", v: 1 });
  assert.deepEqual(unsign(v), { uid: "a", v: 1 });
  const [body, sig] = v.split(".");
  const forged = Buffer.from(JSON.stringify({ uid: "b", v: 1 })).toString("base64url");
  assert.equal(unsign(`${forged}.${sig}`), null);
  assert.equal(unsign(`${body}.x${sig}`), null);
});

test("phone and email normalization", () => {
  assert.equal(normalizePhone("00964 770 123 4567"), "+9647701234567");
  assert.equal(normalizePhone("٠٧٧٠١٢٣٤٥٦٧"), "07701234567");
  assert.equal(normalizePhone("12"), null);
  assert.equal(normalizeEmail(" A@B.com "), "a@b.com");
  assert.equal(normalizeEmail("nope"), null);
});
