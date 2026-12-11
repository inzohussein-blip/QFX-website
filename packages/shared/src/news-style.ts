// شكل الخبر في القناة وهويتها (فكرة من Spir): عدة أشكال، طقم إيموجي، سطر أعلى وأسفل، جمل افتتاحية تتبدل،
// وسطر «يؤثر على» للأزواج المختارة. الناتج بصيغة التنسيق البسيط (**عريض** __مائل__ [نص](رابط)).
import { newsImpact, PAIRS, type PairImpact } from "./pairs";

export type NewsStyle = "classic" | "modern" | "compact" | "detailed" | "breaking";
export type EmojiTheme = "classic" | "gold" | "blue" | "minimal" | "none";

export const NEWS_STYLES: Record<NewsStyle, { label: string; desc: string }> = {
  classic: { label: "الأصلي", desc: "عنوان وملخص ثم الوسوم والمصدر (الشكل الحالي)" },
  modern: { label: "عصري", desc: "سطر الأهمية والأزواج، عنوان واضح، ملخص قصير، التأثير المتوقع، والمصدر" },
  compact: { label: "مختصر", desc: "سطران: العنوان والتأثير — للقنوات السريعة" },
  detailed: { label: "مفصّل", desc: "الملخص كاملاً، التأثير مع السبب، ومقياس الأهمية" },
  breaking: { label: "شريط عاجل", desc: "مثل شريط الأخبار في التلفزيون، يلفت النظر" },
};

interface Theme {
  label: string;
  news: string;
  breaking: string;
  impact: string;
  up: string;
  down: string;
  src: string;
  crit: string;
  high: string;
  mid: string;
  low: string;
}

export const EMOJI_THEMES: Record<EmojiTheme, Theme> = {
  classic: { label: "كلاسيك", news: "📰", breaking: "🚨", impact: "🎯", up: "🔺", down: "🔻", src: "🔗", crit: "🔴", high: "🟠", mid: "🟡", low: "⚪" },
  gold: { label: "ذهبي", news: "🟡", breaking: "⚡", impact: "💰", up: "📈", down: "📉", src: "↗", crit: "🔥", high: "⭐", mid: "✨", low: "·" },
  blue: { label: "أزرق", news: "🔷", breaking: "🔵", impact: "🎯", up: "⬆️", down: "⬇️", src: "🌐", crit: "🔵", high: "🔷", mid: "🔹", low: "▫️" },
  minimal: { label: "هادئ", news: "▪️", breaking: "❗", impact: "↳", up: "▲", down: "▼", src: "›", crit: "●", high: "●", mid: "○", low: "·" },
  none: { label: "بدون إيموجي", news: "", breaking: "", impact: "", up: "↑", down: "↓", src: "", crit: "", high: "", mid: "", low: "" },
};

const OPENERS = ["من الأسواق:", "تابعوا معنا:", "خبر يهمكم:", "تحديث السوق:", "الآن في الأسواق:", "متابعة:", "أبرز ما حدث:", "للمتداولين:"];

export interface NewsStyleSettings {
  style: NewsStyle;
  theme: EmojiTheme;
  header: string; // سطر أعلى كل خبر
  footer: string; // سطر أسفل كل خبر
  openers: boolean; // جملة افتتاحية تتبدل
  auto_breaking: boolean; // الخبر العاجل يأخذ شكل «شريط عاجل» تلقائياً
  pairs: string[]; // أزواجك المهمة (سطر «يؤثر على»)
  pairs_only: boolean; // انشر فقط الأخبار التي تؤثر على أزواجك
}

export const DEFAULT_NEWS_STYLE: NewsStyleSettings = {
  style: "classic",
  theme: "classic",
  header: "",
  footer: "",
  openers: false,
  auto_breaking: true,
  pairs: [],
  pairs_only: false,
};

export interface NewsView {
  title: string;
  summary: string;
  tags: string[]; // وسوم جاهزة (#الذهب)
  source: string;
  link: string | null;
  raw: string; // النص الأصلي (لتحليل التأثير)
  score: number;
  breaking: boolean;
  key: string; // يثبّت الجملة الافتتاحية لنفس الخبر
}

const LEVEL = (score: number): [keyof Theme, string] =>
  score >= 80 ? ["crit", "عاجل ومهم جداً"] : score >= 60 ? ["high", "مهم"] : score >= 40 ? ["mid", "متوسط"] : ["low", "عادي"];
const meter = (score: number) => {
  const n = Math.max(0, Math.min(5, Math.round(score / 20)));
  return "▰".repeat(n) + "▱".repeat(5 - n);
};
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const pick = <T,>(list: T[], seed: string) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};
// العناوين القادمة من المصادر قد تحوي رموز التنسيق
const safe = (s: string) => s.replace(/\*\*|__|`/g, "").replace(/\[|\]/g, (c) => (c === "[" ? "(" : ")"));

export function impactFor(v: Pick<NewsView, "raw" | "title">, pairs: string[]): PairImpact[] {
  return pairs.length ? newsImpact(`${v.raw} ${v.title}`, pairs) : [];
}

/** يبني نص الخبر للقناة حسب الشكل والهوية */
export function formatNews(v: NewsView, st: NewsStyleSettings, opts: { showTags: boolean; showSource: boolean }): string {
  const e = EMOJI_THEMES[st.theme] ?? EMOJI_THEMES.classic;
  let style = st.style;
  if (v.breaking && st.auto_breaking && style !== "classic") style = "breaking";
  const t = safe(v.title);
  const sum = safe(v.summary);
  const imp = impactFor(v, st.pairs);
  const arrow = (d: number) => (d > 0 ? e.up : d < 0 ? e.down : "•");
  const impShort = imp.length ? `${e.impact} ${imp.map((x) => `#${x.pair} ${arrow(x.dir)}`).join(" · ")}`.trim() : "";
  const impLong = imp
    .map((x) => `${e.impact} ${(PAIRS[x.pair]?.label ?? x.pair).replace(/^\S+\s/, "")} ${arrow(x.dir)}${x.why ? ` — ${x.why}` : ""}`.trim())
    .join("\n");
  const tags = opts.showTags ? v.tags.join(" ") : "";
  const srcLink = opts.showSource ? (v.link ? `[${safe(v.source) || "المصدر"}](${v.link})` : safe(v.source)) : "";
  const [lvl, lvlText] = LEVEL(v.score);
  const opener = st.openers ? `__${pick(OPENERS, v.key || t)}__\n` : "";
  const pairTags = imp.map((x) => `#${x.pair}`).join(" ");
  const withE = (emoji: string, text: string) => (emoji ? `${emoji} ${text}` : text);
  const hasSum = sum && sum !== t;

  let text: string;
  switch (style) {
    case "compact":
      text = [`${opener}${withE(e.news, `**${t}**`)}`, impShort, srcLink ? withE(e.src, srcLink) : ""].filter(Boolean).join("\n");
      break;
    case "detailed":
      text = [
        `${opener}${withE(e.news, `**${t}**`)}`,
        hasSum ? sum : "",
        impLong,
        `📊 الأهمية: ${meter(v.score)} ${lvlText}`,
        [tags, srcLink ? withE(e.src, srcLink) : ""].filter(Boolean).join("\n"),
      ].filter(Boolean).join("\n\n");
      break;
    case "breaking":
      text = [withE(e.breaking, `**عاجل | ${t}**`), "━━━━━━━━━━", impShort, srcLink].filter(Boolean).join("\n");
      break;
    case "modern":
      text = [
        `${opener}${withE(e[lvl], `**${lvlText}**`)}${pairTags ? ` · ${pairTags}` : ""}`.trim(),
        `**${t}**`,
        hasSum ? clip(sum, 260) : "",
        impLong,
        [srcLink ? withE(e.src, srcLink) : "", tags].filter(Boolean).join(" · "),
      ].filter(Boolean).join("\n\n");
      break;
    default: {
      // الأصلي: كما كان سابقاً + سطر التأثير إن وُجدت أزواج
      const lines = [`${opener}${withE(e.news, `**${t}**`)}`];
      if (hasSum) lines.push("", clip(sum, 400));
      if (impShort) lines.push("", impShort);
      if (tags) lines.push("", tags);
      if (srcLink) lines.push(`المصدر: ${srcLink}`);
      text = lines.join("\n");
    }
  }
  const head = st.header.trim() ? `${st.header.trim()}\n` : "";
  const foot = st.footer.trim() ? `\n\n${st.footer.trim()}` : "";
  return `${head}${text}${foot}`.trim();
}

/** خبر تجريبي لمعاينة الأشكال في اللوحة */
export const SAMPLE_NEWS: NewsView = {
  title: "الذهب يرتفع مع تراجع الدولار بعد بيانات تضخم أقل من المتوقع",
  summary: "صعد الذهب لأعلى مستوى في أسبوعين بعدما أظهرت بيانات أسعار المستهلكين الأمريكية تباطؤ التضخم، ما عزّز رهانات خفض الفائدة.",
  tags: ["#الذهب", "#بيانات_اقتصادية"],
  source: "Reuters",
  link: "https://example.com/news",
  raw: "Gold rises as dollar falls after cooler than expected inflation data",
  score: 78,
  breaking: false,
  key: "sample",
};
