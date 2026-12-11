import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCloudflareIp, realClientIp } from "../lib/client-ip";

const bag = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

describe("realClientIp", () => {
  it("uses the connecting address when not behind Cloudflare", () => {
    assert.equal(realClientIp(bag({ "x-real-ip": "5.6.7.8" })), "5.6.7.8");
    assert.equal(realClientIp(bag({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" })), "5.6.7.8");
  });
  it("ignores a forged cf-connecting-ip from a non-Cloudflare peer", () => {
    assert.equal(realClientIp(bag({ "x-real-ip": "5.6.7.8", "cf-connecting-ip": "1.1.1.1" })), "5.6.7.8");
  });
  it("trusts cf-connecting-ip when the peer is Cloudflare", () => {
    assert.equal(realClientIp(bag({ "x-real-ip": "172.70.1.2", "cf-connecting-ip": "5.6.7.8" })), "5.6.7.8");
    assert.equal(realClientIp(bag({ "x-real-ip": "2606:4700::1", "cf-connecting-ip": "2001:db8::5" })), "2001:db8::5");
  });
  it("knows Cloudflare ranges", () => {
    assert.equal(isCloudflareIp("104.16.0.1"), true);
    assert.equal(isCloudflareIp("8.8.8.8"), false);
    assert.equal(isCloudflareIp("garbage"), false);
  });
});
