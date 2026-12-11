import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_BROKER_NAME, EMPTY_LINKS, normalizeLinks, normalizeTelegram, normalizeWhatsapp, resolveLinks } from "../config/site-links";

test("telegram links normalize to https://t.me/…", () => {
  assert.equal(normalizeTelegram("@qfx_channel"), "https://t.me/qfx_channel");
  assert.equal(normalizeTelegram("t.me/qfx_channel"), "https://t.me/qfx_channel");
  assert.equal(normalizeTelegram("https://t.me/+AbCdEf123"), "https://t.me/+AbCdEf123");
  assert.equal(normalizeTelegram("javascript:alert(1)"), "");
  assert.equal(normalizeTelegram("https://evil.com/x"), "");
});

test("whatsapp keeps digits only", () => {
  assert.equal(normalizeWhatsapp("+964 770 123 4567"), "9647701234567");
  assert.equal(normalizeWhatsapp("00964-770-123-4567"), "9647701234567");
  assert.equal(normalizeWhatsapp("123"), "");
});

test("invalid values are dropped, unsafe referral schemes rejected", () => {
  const l = normalizeLinks({ referralUrl: "javascript:alert(1)", email: "not-an-email", brokerName: "  Exness  " });
  assert.equal(l.referralUrl, "");
  assert.equal(l.email, "");
  assert.equal(l.brokerName, "Exness");
});

test("saved values win over env, env over defaults", () => {
  const r = resolveLinks(EMPTY_LINKS, { referralUrl: "https://broker.com/ref?a=1", telegramUrl: "@chan" });
  assert.equal(r.joinHref, "https://broker.com/ref?a=1");
  assert.equal(r.telegramUrl, "https://t.me/chan");
  assert.equal(r.brokerName, DEFAULT_BROKER_NAME);
  const s = resolveLinks(normalizeLinks({ brokerName: "X", whatsapp: "+9647701234567" }), { brokerName: "Y" });
  assert.equal(s.brokerName, "X");
  assert.equal(s.joinHref, "/#join");
  assert.equal(s.supportHref, "https://wa.me/9647701234567");
});
