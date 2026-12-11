import {
  Link2, Contact, Filter, Zap, Network, Star, Gauge,
  Activity, BarChart3, BookOpen, Bell, Bot, CandlestickChart, MessagesSquare, CalendarDays, DatabaseBackup, FileClock, GitBranch, Home, Image, Inbox, LineChart,
  Newspaper, PanelsTopLeft, PenSquare, Send, Settings, ShieldCheck, Users, UsersRound, Workflow, type LucideIcon,
} from "lucide-react";

// خمس مجموعات بالأعلى (مثل لوحة Spir) وتحت كل مجموعة تبويبات صفحاتها
export const NAV_GROUPS = [
  { key: "publish", label: "النشر", short: "النشر", icon: Send },
  { key: "content", label: "المحتوى والمصادر", short: "المحتوى", icon: Newspaper },
  { key: "markets", label: "الأسواق والتداول", short: "الأسواق", icon: CandlestickChart },
  { key: "clients", label: "العملاء", short: "العملاء", icon: UsersRound },
  { key: "manage", label: "الأداء والإدارة", short: "الإدارة", icon: Settings },
] as const;
export type NavGroup = (typeof NAV_GROUPS)[number]["key"];

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
  adminOnly?: boolean;
  /** يُخفى في «الوضع البسيط» */
  tech?: boolean;
  badge?: "pending" | "failed" | "leads";
  keywords?: string;
}

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "نظرة عامة", icon: Home, group: "publish", keywords: "overview dashboard" },
  { href: "/admin/flow", label: "التدفق والسجل", icon: Workflow, group: "publish", badge: "failed", keywords: "flow log سجل" },
  { href: "/admin/flow-map", label: "خريطة المسار", icon: Network, group: "publish", tech: true, keywords: "map flow pipeline خريطة مسار مصادر قنوات" },
  { href: "/admin/review", label: "المراجعة والموافقة", icon: Inbox, group: "publish", badge: "pending", keywords: "review approval موافقة" },
  { href: "/admin/compose", label: "منشور جديد", icon: PenSquare, group: "publish", keywords: "post new compose كتابة" },
  { href: "/admin/calendar", label: "تقويم المحتوى", icon: CalendarDays, group: "publish", keywords: "calendar schedule جدولة" },
  { href: "/admin/articles", label: "المقالات", icon: BookOpen, group: "publish", keywords: "blog articles مدونة مقالات" },
  { href: "/admin/newsroom", label: "غرفة الأخبار والأجندة", icon: Newspaper, group: "content", keywords: "news agenda calendar أجندة" },
  { href: "/admin/favorites", label: "المفضلة", icon: Star, group: "content", keywords: "favorites starred مفضلة مهمة نجمة" },
  { href: "/admin/rules", label: "القواعد والقوالب", icon: GitBranch, group: "content", tech: true, keywords: "rules policy templates سياسة كلمات" },
  { href: "/admin/media", label: "مكتبة الصور", icon: Image, group: "content", tech: true, keywords: "media images صور" },
  { href: "/admin/site", label: "محتوى الموقع", icon: PanelsTopLeft, group: "content", keywords: "content texts sections cms نصوص أقسام ترتيب" },
  { href: "/admin/contact", label: "الروابط والتواصل", icon: Contact, group: "content", keywords: "contact whatsapp telegram email broker referral واتساب بريد وسيط إحالة تواصل قناة" },
  { href: "/admin/signals", label: "التوصيات والأداء", icon: LineChart, group: "markets", keywords: "signals performance أداء" },
  { href: "/admin/strategies", label: "بوتات التحليل", icon: Bot, group: "markets", tech: true, keywords: "strategies backtest استراتيجيات اختبار" },
  { href: "/admin/mt5", label: "ربط MT5", icon: CandlestickChart, group: "markets", tech: true, keywords: "mt5 metatrader منصة صفقات" },
  { href: "/admin/alerts", label: "تنبيهات الأسعار", icon: Bell, group: "markets", keywords: "price alerts سعر" },
  { href: "/admin/scenarios", label: "السيناريوهات", icon: Zap, group: "markets", tech: true, keywords: "scenarios automation n8n webhook أتمتة سيناريو شروط" },
  { href: "/admin/crm", label: "العملاء والأعضاء", icon: UsersRound, group: "clients", badge: "leads", keywords: "crm leads members إحالة" },
  { href: "/admin/funnel", label: "مسار التحويل", icon: Filter, group: "clients", tech: true, keywords: "funnel conversion تحويل مسار إيداع مصادر" },
  { href: "/admin/links", label: "الروابط والنقرات", icon: Link2, group: "clients", tech: true, keywords: "links clicks go ref روابط نقرات تتبع إحالة" },
  { href: "/admin/comments", label: "تعليقات المجتمع", icon: MessagesSquare, group: "clients", keywords: "comments moderation تعليقات إشراف" },
  { href: "/admin/performance", label: "أداء الأقسام", icon: Gauge, group: "manage", keywords: "performance stats أداء إحصائيات أقسام" },
  { href: "/admin/system", label: "صحة النظام", icon: Activity, group: "manage", keywords: "system health status حالة" },
  { href: "/admin/activity", label: "سجل النشاط", icon: FileClock, group: "manage", tech: true, keywords: "activity audit نشاط" },
  { href: "/admin/settings", label: "الإعدادات", icon: Settings, group: "manage", keywords: "settings destinations sources مصادر أماكن" },
  { href: "/admin/team", label: "الفريق", icon: Users, group: "manage", adminOnly: true, keywords: "team roles أدوار" },
  { href: "/admin/backup", label: "النسخ الاحتياطي", icon: DatabaseBackup, group: "manage", tech: true, adminOnly: true, keywords: "backup restore نسخة" },
];

export const QUICK_ACTIONS = [
  { href: "/admin/compose", label: "اكتب منشوراً جديداً", icon: PenSquare },
  { href: "/admin/signals#new", label: "أرسل توصية", icon: BarChart3 },
  { href: "/admin/flow-map", label: "افتح خريطة المسار", icon: Network },
  { href: "/admin/review", label: "راجع المنشورات المعلّقة", icon: Inbox },
  { href: "/admin/system", label: "شغّل المهام الآن", icon: ShieldCheck },
];
