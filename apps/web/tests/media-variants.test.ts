import { test } from "node:test";
import assert from "node:assert/strict";
import { isSmallVariant, mediaSrcSet, smallKeyOf, smallUrl } from "../lib/media-variants";

test("small variant only for responsive uploads", () => {
  assert.equal(smallUrl("https://x.com/media/abc-12.r.webp"), "https://x.com/media/abc-12.r.sm.webp");
  assert.equal(smallUrl("https://x.com/media/old.webp"), "https://x.com/media/old.webp");
  assert.equal(smallUrl("/media/a.r.webp?v=2"), "/media/a.r.sm.webp?v=2");
  assert.equal(smallKeyOf("a.jpg"), "a.jpg");
  assert.ok(isSmallVariant("a.r.sm.webp"));
  assert.ok(!isSmallVariant("a.r.webp"));
  assert.equal(mediaSrcSet("/media/old.png"), undefined);
  assert.equal(mediaSrcSet("/media/a.r.webp"), "/media/a.r.sm.webp 640w, /media/a.r.webp 1600w");
});

test("backups are never public", async () => {
  const { isPrivateKey } = await import("@qfx/shared/storage");
  assert.ok(isPrivateKey("backups/db/2026-01-01.json.gz"));
  assert.ok(isPrivateKey(".hidden"));
  assert.ok(!isPrivateKey("abc.r.webp"));
  assert.ok(!isPrivateKey("charts/x.png"));
});
