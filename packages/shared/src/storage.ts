/**
 * تخزين الصور على Railway Storage Bucket (متوافق مع S3) — بدون SDK ثقيل.
 * المتغيرات (تُربط من الـBucket في Railway عبر Variable References):
 *   S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION (افتراضي auto)
 *   تُقبل كذلك أسماء AWS_* القياسية (AWS_ENDPOINT_URL, AWS_S3_BUCKET_NAME, ...).
 *   S3_PATH_STYLE=1 لفرض أسلوب المسار بدل النطاق الفرعي.
 * الملفات خاصة؛ تُعرض للعامة عبر /media/<key> في الموقع (تحويل لرابط موقّع قصير العمر).
 *
 * Cloudflare R2 للصور (اختياري): R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
 *   + MEDIA_PUBLIC_URL (نطاق R2 العام مثل https://media.qfx-group.com). عند ضبطها تصير الصور على R2
 *   وتبقى النسخ الاحتياطية للقاعدة خاصة في Railway Bucket (privateBucket)، وتُنسخ الصور القديمة تلقائياً.
 */
import { AwsClient } from "aws4fetch";

export interface BucketConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  pathStyle: boolean;
}

const pick = (...names: string[]) => {
  for (const n of names) {
    const v = process.env[n]?.trim();
    if (v) return v;
  }
  return "";
};

function r2Config(): BucketConfig | null {
  const endpoint = pick("R2_ENDPOINT").replace(/\/$/, "");
  const bucket = pick("R2_BUCKET");
  const accessKeyId = pick("R2_ACCESS_KEY_ID");
  const secretAccessKey = pick("R2_SECRET_ACCESS_KEY");
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: /^https?:\/\//.test(endpoint) ? endpoint : `https://${endpoint}`,
    bucket,
    accessKeyId,
    secretAccessKey,
    region: "auto",
    pathStyle: true,
  };
}

/** إعداد Railway Bucket (S3_*) — للنسخ الاحتياطية الخاصة، وللصور إن لم يُضبط R2 */
export function privateBucketConfig(): BucketConfig | null {
  const endpoint = pick("S3_ENDPOINT", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_S3", "ENDPOINT").replace(/\/$/, "");
  const bucket = pick("S3_BUCKET", "AWS_S3_BUCKET_NAME", "BUCKET");
  const accessKeyId = pick("S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID", "ACCESS_KEY_ID");
  const secretAccessKey = pick("S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "SECRET_ACCESS_KEY");
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: /^https?:\/\//.test(endpoint) ? endpoint : `https://${endpoint}`,
    bucket,
    accessKeyId,
    secretAccessKey,
    region: pick("S3_REGION", "AWS_DEFAULT_REGION", "AWS_REGION", "REGION") || "auto",
    pathStyle: pick("S3_PATH_STYLE", "AWS_S3_FORCE_PATH_STYLE") === "1" || pick("S3_PATH_STYLE", "AWS_S3_FORCE_PATH_STYLE") === "true",
  };
}

/** مفتاح آمن: أحرف لاتينية وأرقام و . _ - / فقط، بدون .. */
export function safeKey(key: string): string | null {
  const k = key.replace(/^\/+/, "");
  if (!/^[\w./-]{1,300}$/.test(k) || k.includes("..") || k.endsWith("/")) return null;
  return k;
}

const unxml = (v: string) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const encKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");

export class Bucket {
  private aws: AwsClient;
  constructor(readonly cfg: BucketConfig) {
    this.aws = new AwsClient({ accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, service: "s3", region: cfg.region });
  }

  private base(): string {
    const u = new URL(this.cfg.endpoint);
    return this.cfg.pathStyle ? `${u.origin}/${this.cfg.bucket}` : `${u.protocol}//${this.cfg.bucket}.${u.host}`;
  }

  url(key: string) {
    return `${this.base()}/${encKey(key)}`;
  }

  async put(key: string, body: Uint8Array | ArrayBuffer | string, contentType: string): Promise<void> {
    const res = await this.aws.fetch(this.url(key), {
      method: "PUT",
      body: body as BodyInit,
      headers: { "content-type": contentType, "cache-control": "public, max-age=31536000, immutable" },
    });
    if (!res.ok) throw new Error(`bucket put ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }

  async remove(key: string): Promise<void> {
    const res = await this.aws.fetch(this.url(key), { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error(`bucket delete ${res.status}`);
  }

  /** رابط موقّع (GET للعرض أو PUT للرفع المباشر من المتصفح) */
  async presign(key: string, method: "GET" | "PUT", expiresSec: number, contentType?: string): Promise<string> {
    const u = new URL(this.url(key));
    u.searchParams.set("X-Amz-Expires", String(expiresSec));
    const req = await this.aws.sign(u.toString(), {
      method,
      headers: contentType ? { "content-type": contentType } : undefined,
      aws: { signQuery: true },
    });
    return req.url;
  }

  async head(key: string): Promise<boolean> {
    const res = await this.aws.fetch(this.url(key), { method: "HEAD" });
    return res.ok;
  }

  async get(key: string): Promise<{ body: Uint8Array; contentType: string } | null> {
    const res = await this.aws.fetch(this.url(key));
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`bucket get ${res.status}`);
    return { body: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "application/octet-stream" };
  }

  /** كل المفاتيح (مع التصفح بين الصفحات) */
  async listAllKeys(prefix = ""): Promise<string[]> {
    const keys: string[] = [];
    let token = "";
    for (let page = 0; page < 100; page++) {
      const u = new URL(`${this.base()}/`);
      u.searchParams.set("list-type", "2");
      u.searchParams.set("max-keys", "1000");
      if (prefix) u.searchParams.set("prefix", prefix);
      if (token) u.searchParams.set("continuation-token", token);
      const res = await this.aws.fetch(u.toString());
      if (!res.ok) throw new Error(`bucket list ${res.status}`);
      const xml = await res.text();
      for (const m of xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)) keys.push(unxml(m[1] ?? ""));
      token = unxml(xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? "");
      if (!token) break;
    }
    return keys;
  }

  /** قائمة الملفات (ListObjectsV2) — حتى 1000 عنصر، الأحدث أولاً */
  async list(prefix = "", max = 500): Promise<{ key: string; size: number; modified: string }[]> {
    const u = new URL(`${this.base()}/`);
    u.searchParams.set("list-type", "2");
    u.searchParams.set("max-keys", String(Math.min(max, 1000)));
    if (prefix) u.searchParams.set("prefix", prefix);
    const res = await this.aws.fetch(u.toString());
    if (!res.ok) throw new Error(`bucket list ${res.status}`);
    const xml = await res.text();
    const out: { key: string; size: number; modified: string }[] = [];
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const body = m[1] ?? "";
      const tag = (t: string) => body.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? "";
      const key = unxml(tag("Key"));
      out.push({ key, size: Number(tag("Size")) || 0, modified: tag("LastModified") });
    }
    return out.sort((a, b) => b.modified.localeCompare(a.modified));
  }
}

/** إعداد مخزن الصور العامة: R2 إن ضُبط، وإلا Railway Bucket */
export function bucketConfig(): BucketConfig | null {
  return r2Config() ?? privateBucketConfig();
}

let cached: Bucket | null | undefined;
/** مخزن الصور (R2 أو Railway) */
export function bucket(): Bucket | null {
  if (cached === undefined) {
    const cfg = bucketConfig();
    cached = cfg ? new Bucket(cfg) : null;
  }
  return cached;
}

let cachedPrivate: Bucket | null | undefined;
/** المخزن الخاص (Railway Bucket) — النسخ الاحتياطية للقاعدة، لا يُعرض للعامة أبداً */
export function privateBucket(): Bucket | null {
  if (cachedPrivate === undefined) {
    const cfg = privateBucketConfig();
    cachedPrivate = cfg ? new Bucket(cfg) : null;
  }
  return cachedPrivate;
}

/** المخزن القديم للصور عند الانتقال إلى R2 (Railway Bucket)، وإلا null */
export function legacyMediaBucket(): Bucket | null {
  return r2Config() ? privateBucket() : null;
}

/** مسارات خاصة لا تُعرض عبر /media ولا تُنسخ إلى المخزن العام */
export const isPrivateKey = (key: string) => key.startsWith("backups/") || key.startsWith(".");

/** الرابط العام لملف: عبر الموقع (/media/...) أو MEDIA_PUBLIC_URL إن وُجد CDN */
export const mediaPublicBase = () => process.env.MEDIA_PUBLIC_URL?.trim().replace(/\/$/, "") || null;

export function publicMediaUrl(key: string, siteUrl = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? ""): string {
  const base = (process.env.MEDIA_PUBLIC_URL?.trim() || `${siteUrl.replace(/\/$/, "")}/media`).replace(/\/$/, "");
  return `${base}/${encKey(key)}`;
}
