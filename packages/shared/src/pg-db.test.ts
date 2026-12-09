// يعمل فقط إذا ضُبط TEST_DATABASE_URL (قاعدة فارغة للاختبار)
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createSql, PgDb } from "./pg-db";
import { migrate } from "./pg-migrate";

const url = process.env.TEST_DATABASE_URL;
const sql = url ? createSql(url) : null;
const db = sql ? new PgDb(sql) : null;

before(async () => {
  if (sql) await migrate(sql);
});
after(async () => {
  await sql?.end();
});

test("pg-db: insert/select/update/upsert/delete", { skip: !db }, async () => {
  const ins = await db!.from("leads").insert({ full_name: "تجربة", phone: "+9647700000000", topics: ["gold"] }).select("id, public_id, topics, created_at").single();
  assert.equal(ins.error, null);
  assert.match(ins.data.public_id, /^QFX-\d+$/);
  assert.deepEqual(ins.data.topics, ["gold"]);
  assert.equal(typeof ins.data.created_at, "string");

  const up = await db!.from("leads").update({ plan: "paid", status: "verified" }).eq("id", ins.data.id).select("plan, status").single();
  assert.deepEqual(up.data, { plan: "paid", status: "verified" });

  const set = await db!.from("settings").upsert({ key: "x.test", value: { a: 1, list: [1, 2] } }).select("value").single();
  assert.deepEqual(set.data.value, { a: 1, list: [1, 2] });
  await db!.from("settings").upsert({ key: "x.test", value: { a: 2 } });
  const g = await db!.from("settings").select("value").eq("key", "x.test").maybeSingle();
  assert.deepEqual(g.data.value, { a: 2 });

  const p = await db!.from("posts").insert({ body: "hello", kind: "news", status: "pending", categories: ["gold", "forex"], results: [{ ok: true }] }).select("*").single();
  assert.equal(p.error, null);
  assert.deepEqual(p.data.results, [{ ok: true }]);
  const inq = await db!.from("posts").select("id").in("status", ["pending", "failed"]).contains("categories", ["gold"]);
  assert.equal(inq.error, null);
  assert.equal(inq.data.length, 1);
  const c = await db!.from("posts").select("id", { count: "exact", head: true }).eq("status", "pending");
  assert.equal(c.count, 1);
  const o = await db!.from("posts").select("id").or("title.ilike.*hel*,body.ilike.*hel*").not("score", "is", null);
  assert.equal(o.data.length, 0);
  const dup = await db!.from("posts").insert({ body: "a", external_id: "e1" });
  assert.equal(dup.error, null);
  const dup2 = await db!.from("posts").insert({ body: "b", external_id: "e1" });
  assert.equal(dup2.error?.code, "23505");

  const del = await db!.from("posts").delete({ count: "exact" }).lt("created_at", new Date(Date.now() + 60_000).toISOString());
  assert.equal(del.count, 2);
  const bad = await db!.from("posts").select("nope");
  assert.ok(bad.error);
  const num = await db!.from("price_alerts").insert({ symbol: "XAUUSD", direction: "above", price: 2650.5 }).select("price").single();
  assert.equal(num.data.price, 2650.5);
});
