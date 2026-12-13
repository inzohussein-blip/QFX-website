// مصادر الأخبار: Investing (عربي) و TradingView فقط — البوت يضيف طريقة الجلب.
// مصادر أقل = طلبات أقل كل 5 دقائق (استهلاك أقل على Railway) ونشر من مصادر موثوقة فقط.
export const NEWS_SOURCE_META = [
  { id: "inv_fx", label: "Investing عربي — العملات", on: true, url: "https://sa.investing.com/rss/news_1.rss" },
  { id: "inv_eco", label: "Investing عربي — الاقتصاد", on: true, url: "https://sa.investing.com/rss/news_14.rss" },
  { id: "inv_cmd", label: "Investing عربي — السلع", on: false, url: "https://sa.investing.com/rss/news_11.rss" },
  { id: "tv_news", label: "TradingView News", on: true, note: "واجهة غير رسمية وقد تتغير" },
] as const;
