/**
 * وسوم الكاش المشتركة بين الصفحات (unstable_cache + revalidateTag).
 * كل صفحة تقرأ نفس النسخة المخزّنة بدل استعلام قاعدة بيانات منفصل، وتُحدَّث عند التغيير
 * (حفظ من اللوحة، أو نداء البوت لـ /api/revalidate) — لا استعلامات مع كل زيارة.
 */
export const TAGS = {
  signals: "signals",
  news: "news",
  articles: "articles",
  site: "site-settings",
  links: "tracked-links",
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];
export const ALL_TAGS: string[] = Object.values(TAGS);
