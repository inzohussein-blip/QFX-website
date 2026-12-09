// طبقة قاعدة بيانات Postgres (Railway) بنفس واجهة الاستعلامات التي كان المشروع يستخدمها من supabase-js:
//   db.from("posts").select("id, title").eq("status", "pending").order("created_at", { ascending: false }).limit(20)
// تولّد SQL بمعاملات (parameterized) — لا دمج نصوص من المستخدم داخل الاستعلام إطلاقاً.
/* eslint-disable @typescript-eslint/no-explicit-any */
import postgres from "postgres";

type Row = Record<string, any>;
export interface DbResult<T = any> {
  data: T;
  error: { message: string; code?: string } | null;
  count: number | null;
}

interface ColInfo {
  type: string; // udt_name: jsonb, _text, uuid, post_status...
}
interface TableInfo {
  cols: Map<string, ColInfo>;
  pk: string[];
}

const IDENT = /^[a-z_][a-z0-9_]*$/;
const q = (id: string) => {
  if (!IDENT.test(id)) throw new Error(`invalid identifier: ${id}`);
  return `"${id}"`;
};

/** يحوّل التواريخ لنصوص ISO والأرقام العشرية لأرقام — نفس شكل البيانات الذي كانت تعيده Supabase */
export function createSql(url: string, opts: { max?: number } = {}) {
  // نص Postgres مثل "2026-12-09 10:11:12.5+00" → ISO "2026-12-09T10:11:12.500Z"
  const iso = (v: string) => {
    let s = v.replace(" ", "T");
    if (/[+-]\d\d$/.test(s)) s += ":00";
    else if (/T\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(s)) s += "Z";
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? v : d.toISOString();
  };
  return postgres(url, {
    max: opts.max ?? 5,
    idle_timeout: 30,
    connect_timeout: 15,
    prepare: true,
    onnotice: () => {},
    types: {
      numeric: { to: 1700, from: [1700], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) },
      int8: { to: 20, from: [20], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) },
      timestamptz: { to: 1184, from: [1184, 1114], serialize: (x: unknown) => (x instanceof Date ? x.toISOString() : String(x)), parse: (x: string) => iso(x) },
    },
  });
}

export type Sql = ReturnType<typeof createSql>;

export class PgDb {
  private meta = new Map<string, Promise<TableInfo>>();
  constructor(readonly sql: Sql) {}

  from(table: string) {
    return new PgQuery(this, table);
  }

  /** أعمدة الجدول وأنواعها ومفتاحه الأساسي (تُقرأ مرة واحدة وتُحفظ) */
  table(name: string): Promise<TableInfo> {
    let p = this.meta.get(name);
    if (!p) {
      p = (async () => {
        const cols = await this.sql.unsafe(
          `select column_name, udt_name from information_schema.columns where table_schema = 'public' and table_name = $1`,
          [name],
        );
        if (!cols.length) throw Object.assign(new Error(`relation "${name}" does not exist`), { code: "42P01" });
        const pk = await this.sql.unsafe(
          `select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
           where i.indrelid = ('public.' || $1)::regclass and i.indisprimary`,
          [name],
        );
        return {
          cols: new Map(cols.map((c: any) => [c.column_name as string, { type: c.udt_name as string }])),
          pk: pk.map((r: any) => r.attname as string),
        };
      })();
      p.catch(() => this.meta.delete(name));
      this.meta.set(name, p);
    }
    return p;
  }
}

type Op = "select" | "insert" | "update" | "upsert" | "delete";
type Cond = (t: TableInfo, p: Params) => string;

class Params {
  list: unknown[] = [];
  add(v: unknown) {
    this.list.push(v);
    return `$${this.list.length}`;
  }
}

/** قيمة جاهزة للإرسال حسب نوع العمود (jsonb ككائن JSON، والمصفوفات كمصفوفات Postgres) */
function encode(t: TableInfo, col: string, v: unknown, p: Params): string {
  const type = t.cols.get(col)?.type;
  if (v === null || v === undefined) return "null";
  if (type === "jsonb" || type === "json") return `${p.add(v)}::jsonb`;
  if (type?.startsWith("_")) return `${p.add(v)}::${type.slice(1)}[]`;
  if (type && !["text", "varchar", "uuid", "bool", "int4", "int8", "int2", "numeric", "float8", "float4", "timestamptz", "timestamp", "date"].includes(type)) {
    // أنواع enum مثل post_status
    return `${p.add(v)}::${q(type)}`;
  }
  return p.add(v instanceof Date ? v.toISOString() : v);
}

/** نتيجة غير مُنمّطة: مصفوفة صفوف، مع السماح بالوصول لحقول (للحالات التي تُرجع صفاً واحداً) */
export type AnyRows = any[] & Record<string, any>;

export class PgQuery<R = AnyRows> implements PromiseLike<DbResult<R>> {
  private op: Op = "select";
  private cols = "*";
  private conds: Cond[] = [];
  private payload: Row | Row[] | null = null;
  private opts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private returning = false;
  private mode: "many" | "single" | "maybe" = "many";
  private orders: { col: string; asc: boolean; nullsFirst?: boolean }[] = [];
  private lim: number | null = null;
  private off = 0;
  private countMode = false;
  private headOnly = false;

  constructor(private db: PgDb, private tableName: string) {}

  select(cols = "*", opts?: { count?: "exact"; head?: boolean }) {
    if (this.op !== "select") this.returning = true;
    this.cols = cols;
    if (opts?.count) this.countMode = true;
    if (opts?.head) this.headOnly = true;
    return this;
  }
  insert(p: Row | Row[]) {
    this.op = "insert";
    this.payload = p;
    return this;
  }
  upsert(p: Row | Row[], opts: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
    this.op = "upsert";
    this.payload = p;
    this.opts = opts;
    return this;
  }
  update(p: Row) {
    this.op = "update";
    this.payload = p;
    return this;
  }
  delete(opts?: { count?: "exact" }) {
    this.op = "delete";
    if (opts?.count) this.countMode = true;
    return this;
  }

  private cmp(c: string, sqlOp: string, v: unknown) {
    this.conds.push((t, p) => `${q(c)} ${sqlOp} ${encode(t, c, v, p)}`);
    return this;
  }
  eq(c: string, v: unknown) {
    if (v === null) return this.is(c, null);
    return this.cmp(c, "=", v);
  }
  neq(c: string, v: unknown) {
    return this.cmp(c, "is distinct from", v);
  }
  gt(c: string, v: unknown) {
    return this.cmp(c, ">", v);
  }
  gte(c: string, v: unknown) {
    return this.cmp(c, ">=", v);
  }
  lt(c: string, v: unknown) {
    return this.cmp(c, "<", v);
  }
  lte(c: string, v: unknown) {
    return this.cmp(c, "<=", v);
  }
  like(c: string, pattern: string) {
    this.conds.push((_t, p) => `${q(c)}::text like ${p.add(pattern)}`);
    return this;
  }
  ilike(c: string, pattern: string) {
    this.conds.push((_t, p) => `${q(c)}::text ilike ${p.add(pattern)}`);
    return this;
  }
  is(c: string, v: null | boolean) {
    this.conds.push(() => `${q(c)} is ${v === null ? "null" : v ? "true" : "false"}`);
    return this;
  }
  in(c: string, vs: unknown[]) {
    if (!vs.length) {
      this.conds.push(() => "false");
      return this;
    }
    // قائمة معاملات منفصلة (col in ($1, $2)) — يستنتج الخادم نوع كل قيمة ويستخدم الفهارس
    this.conds.push((t, p) => `${q(c)} in (${vs.map((v) => encode(t, c, v, p)).join(", ")})`);
    return this;
  }
  /** مصفوفة العمود تحتوي كل القيم المعطاة */
  contains(c: string, vs: unknown[]) {
    this.conds.push((t, p) => `${q(c)} @> ${encode(t, c, vs, p)}`);
    return this;
  }
  not(c: string, op: string, v: unknown) {
    if (op === "is" && v === null) this.conds.push(() => `${q(c)} is not null`);
    else if (op === "like") this.conds.push((_t, p) => `${q(c)}::text not like ${p.add(v)}`);
    else if (op === "eq") this.conds.push((t, p) => `${q(c)} is distinct from ${encode(t, c, v, p)}`);
    else if (op === "in") {
      const list = String(v).replace(/^\(|\)$/g, "").split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
      this.conds.push((_t, p) => `not (${q(c)}::text = any(${p.add(list)}::text[]))`);
    } else throw new Error(`unsupported not(${op})`);
    return this;
  }
  /** صيغة PostgREST: "col.op.value,col2.op.value" (عمليات: eq, neq, lt, lte, gt, gte, is, like, ilike) */
  or(expr: string) {
    const parts = expr.split(",").map((s) => {
      const [col, op, ...rest] = s.trim().split(".");
      const val = rest.join(".");
      return { col, op, val };
    });
    this.conds.push((t, p) => {
      const sqls = parts.map(({ col, op, val }) => {
        if (op === "is") return `${q(col)} is ${val === "null" ? "null" : val === "true" ? "true" : "false"}`;
        if (op === "like" || op === "ilike") return `${q(col)}::text ${op} ${p.add(val.replace(/\*/g, "%"))}`;
        const map: Record<string, string> = { eq: "=", neq: "<>", lt: "<", lte: "<=", gt: ">", gte: ">=" };
        if (!map[op]) throw new Error(`unsupported or: ${op}`);
        return `${q(col)} ${map[op]} ${encode(t, col, val, p)}`;
      });
      return `(${sqls.join(" or ")})`;
    });
    return this;
  }
  order(col: string, o: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    this.orders.push({ col, asc: o.ascending !== false, nullsFirst: o.nullsFirst });
    return this;
  }
  limit(n: number) {
    this.lim = n;
    return this;
  }
  range(from: number, to: number) {
    this.off = from;
    this.lim = to - from + 1;
    return this;
  }
  single<T = any>() {
    this.mode = "single";
    return this as unknown as PgQuery<T>;
  }
  maybeSingle<T = any>() {
    this.mode = "maybe";
    return this as unknown as PgQuery<T | null>;
  }
  returns<T>() {
    return this as unknown as PgQuery<T>;
  }

  private colList(t: TableInfo) {
    if (this.cols.trim() === "*") return "*";
    return this.cols
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => {
        if (!t.cols.has(c)) throw Object.assign(new Error(`column ${this.tableName}.${c} does not exist`), { code: "42703" });
        return q(c);
      })
      .join(", ");
  }

  private where(t: TableInfo, p: Params) {
    return this.conds.length ? ` where ${this.conds.map((c) => c(t, p)).join(" and ")}` : "";
  }

  private tail() {
    const ord = this.orders.length
      ? ` order by ${this.orders.map((o) => `${q(o.col)} ${o.asc ? "asc" : "desc"}${o.nullsFirst === undefined ? (o.asc ? " nulls last" : " nulls first") : o.nullsFirst ? " nulls first" : " nulls last"}`).join(", ")}`
      : "";
    return `${ord}${this.lim !== null ? ` limit ${Math.max(0, Math.floor(this.lim))}` : ""}${this.off ? ` offset ${Math.floor(this.off)}` : ""}`;
  }

  private build(t: TableInfo): { text: string; params: unknown[]; count?: boolean } {
    const p = new Params();
    const tbl = q(this.tableName);
    if (this.op === "select") {
      if (this.countMode && this.headOnly) return { text: `select count(*)::int as n from ${tbl}${this.where(t, p)}`, params: p.list, count: true };
      return { text: `select ${this.colList(t)} from ${tbl}${this.where(t, p)}${this.tail()}`, params: p.list };
    }
    const ret = this.returning || this.mode !== "many" ? ` returning ${this.colList(t)}` : this.countMode ? " returning 1" : "";
    if (this.op === "delete") {
      const where = this.where(t, p);
      if (!where) throw new Error("delete without filter is not allowed");
      return { text: `delete from ${tbl}${where}${ret}`, params: p.list };
    }
    if (this.op === "update") {
      const entries = Object.entries(this.payload as Row).filter(([k, v]) => v !== undefined && t.cols.has(k));
      if (!entries.length) throw new Error("empty update");
      const set = entries.map(([k, v]) => `${q(k)} = ${encode(t, k, v, p)}`);
      if (t.cols.has("updated_at") && !(this.payload as Row).updated_at) set.push(`"updated_at" = now()`);
      const where = this.where(t, p);
      if (!where) throw new Error("update without filter is not allowed");
      return { text: `update ${tbl} set ${set.join(", ")}${where}${ret}`, params: p.list };
    }
    // insert / upsert
    const rows = (Array.isArray(this.payload) ? this.payload : [this.payload!]).map((r) =>
      Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== undefined && t.cols.has(k))),
    );
    if (!rows.length) throw new Error("empty insert");
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const values = rows.map((r) => `(${keys.map((k) => (k in r ? encode(t, k, r[k], p) : "default")).join(", ")})`);
    let text = keys.length ? `insert into ${tbl} (${keys.map(q).join(", ")}) values ${values.join(", ")}` : `insert into ${tbl} default values`;
    if (this.op === "upsert") {
      const conflict = (this.opts.onConflict ?? t.pk.join(",")).split(",").map((s) => s.trim());
      const upd = keys.filter((k) => !conflict.includes(k));
      text += ` on conflict (${conflict.map(q).join(", ")}) ${this.opts.ignoreDuplicates || !upd.length ? "do nothing" : `do update set ${upd.map((k) => `${q(k)} = excluded.${q(k)}`).join(", ")}`}`;
    }
    return { text: text + ret, params: p.list };
  }

  async run(): Promise<DbResult> {
    try {
      const t = await this.db.table(this.tableName);
      const { text, params, count } = this.build(t);
      const rows = (await this.db.sql.unsafe(text, params as any[])) as unknown as Row[];
      if (count) return { data: null, error: null, count: (rows[0] as any)?.n ?? 0 };
      const list = rows.map((r) => ({ ...r }));
      const n = this.countMode ? list.length : null;
      if (this.mode === "single") {
        if (list.length !== 1) return { data: null, error: { message: `JSON object requested, multiple (or no) rows returned (${list.length})`, code: "PGRST116" }, count: null };
        return { data: list[0], error: null, count: null };
      }
      if (this.mode === "maybe") {
        if (list.length > 1) return { data: null, error: { message: "multiple rows returned", code: "PGRST116" }, count: null };
        return { data: list[0] ?? null, error: null, count: null };
      }
      if (this.op !== "select" && !this.returning) return { data: null, error: null, count: n };
      return { data: list, error: null, count: n };
    } catch (e) {
      const err = e as { message?: string; code?: string };
      return { data: null, error: { message: err.message ?? String(e), code: err.code }, count: null };
    }
  }

  then<A = DbResult<R>, B = never>(ok?: ((v: DbResult<R>) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return (this.run() as Promise<DbResult<R>>).then(ok, bad);
  }
}

/** النوع المشترك لقاعدة البيانات (Postgres الحقيقية أو قاعدة المعاينة بالذاكرة) */
export type Db = Pick<PgDb, "from">;
