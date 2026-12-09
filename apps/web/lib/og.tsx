/**
 * أدوات صور المشاركة (next/og / Satori) — منقولة ومكيّفة من fx-partners.
 *
 * 1) الخط: next/og بلا حروف عربية، فنطلب من Google Fonts مجموعة جزئية بالحروف المستخدمة فقط
 *    (بـ User-Agent قديم حتى يرسل TrueType/woff بدل woff2 الذي لا يقرؤه Satori). أي فشل ← بطاقة SVG بديلة.
 * 2) الاتجاه: Satori يشكّل الكلمة العربية صحيحاً لكنه يرصّ الكلمات من اليسار لليمين،
 *    فنعكس ترتيب الكلمات لكل سطر ونكسر الأسطر بأنفسنا.
 */
import { reshapeArabic } from "./arabic-reshape";

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

export function hasArabic(text: string) {
  return ARABIC.test(text);
}

/** الكلمات بترتيب القراءة، والكلمات غير العربية المتتالية تبقى مجموعة واحدة */
export function rtlRuns(text: string): string[] {
  const runs: string[] = [];
  let latin: string[] = [];
  for (const w of text.trim().split(/\s+/).filter(Boolean)) {
    if (ARABIC.test(w)) {
      if (latin.length) runs.push(latin.join(" "));
      latin = [];
      runs.push(w);
    } else latin.push(w);
  }
  if (latin.length) runs.push(latin.join(" "));
  return runs;
}

/** كلمة عربية بترتيب بصري: أشكال الحروف السياقية ثم عكس الأحرف (Satori يرصّها من اليسار لليمين) */
function visualWord(run: string): string {
  return ARABIC.test(run) ? [...reshapeArabic(run)].reverse().join("") : run;
}

export function rtlLines(text: string, maxChars = Infinity): string[] {
  const lines: string[][] = [];
  let line: string[] = [];
  let len = 0;
  for (const run of rtlRuns(text)) {
    if (line.length && len + 1 + run.length > maxChars) {
      lines.push(line);
      line = [];
      len = 0;
    }
    line.push(run);
    len += (line.length > 1 ? 1 : 0) + run.length;
  }
  if (line.length) lines.push(line);
  return lines.map((l) => [...l].reverse().map(visualWord).join(" "));
}

type Style = Record<string, string | number>;

export function RtlText({ text, style, maxChars }: { text: string; style: Style; maxChars?: number }) {
  if (!hasArabic(text)) return <span style={{ display: "flex", ...style }}>{text}</span>;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", ...style }}>
      {rtlLines(text, maxChars).map((l, i) => (
        <span key={i} style={{ display: "flex" }}>
          {l}
        </span>
      ))}
    </div>
  );
}

/**
 * خط صور المشاركة مخزّن مع الموقع (lib/og-fonts — WOFF لأن Satori لا يقرأ WOFF2):
 * لا طلبات لـ Google عند كل صورة، وأسرع وأثبت. الحروف العربية من ملف، واللاتينية والأرقام من آخر.
 */
let fontCache: { name: string; data: ArrayBuffer; weight: 700; style: "normal" }[] | null = null;

export async function loadArabicFont(_text?: string, _weight: 400 | 700 = 700) {
  if (fontCache) return fontCache;
  try {
    const { readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = path.join(process.cwd(), "lib/og-fonts");
    const [ar, lat] = await Promise.all([
      readFile(path.join(dir, "ibm-plex-sans-arabic-arabic-700-normal.woff")),
      readFile(path.join(dir, "ibm-plex-sans-arabic-latin-700-normal.woff")),
    ]);
    const buf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    fontCache = [
      { name: "PlexLatin", data: buf(lat), weight: 700, style: "normal" },
      { name: "Plex", data: buf(ar), weight: 700, style: "normal" },
    ];
    return fontCache;
  } catch {
    return [];
  }
}

export const OG_HEADERS = { "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" };

/** بطاقة SVG بلا خطوط عند تعذّر تحميل الخط */
export function fallbackCard(w = 1200, h = 630): Response {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<rect width="100%" height="100%" fill="#0A1F44"/>` +
    `<text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="120" fill="#ffffff">QFX</text></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
