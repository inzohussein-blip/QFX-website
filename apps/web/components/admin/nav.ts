import {
  Activity, BarChart3, Bell, BookOpen, Bot, CalendarDays, CandlestickChart, Contact, DatabaseBackup, FileClock, Gauge, GitBranch, Home, Hourglass, Image,
  Inbox, LayoutGrid, LineChart, Newspaper, PanelsTopLeft, PenSquare, Settings, Shield, ShieldCheck, Star, Users, UsersRound, Workflow, type LucideIcon,
} from "lucide-react";

// ترتيب اللوحة (مثل لوحة fx-partners): أقسام بالقائمة الجانبية تحت بعض، وكل صفحة إلها مكان واحد.
// الصفحات المتقاربة صارت رابطاً واحداً (HUBS) وفوق صفحاتها شريط تبويبات يتنقل بينها.
export const NAV_GROUPS = [
  { key: "home", label: "الرئيسية" },
  { key: "market", label: "السوق" },
  { key: "trading", label: "التداول" },
  { key: "publish", label: "النشر" },
  { key: "site", label: "الموقع والعملاء" },
  { key: "manage", label: "الإدارة" },
] as const;
export type NavGroup = (typeof NAV_GROUPS)[number]["key"];

export type HubKey = "publish-tools" | "site-content" | "admin";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
  /** صفحة ضمن رابط واحد بالقائمة، تظهر كتبويب فوق الصفحة */
  hub?: HubKey;
  /** لا تظهر بالقائمة الجانبية (تُفتح من «إنشاء جديد» أو البحث) */
  hidden?: boolean;
  adminOnly?: boolean;
  /** يُخفى في «الوضع البسيط» */
  tech?: boolean;
  badge?: "pending" | "failed" | "leads";
  keywords?: string;
}

/** الروابط المجمّعة: اسمها وأيقونتها بالقائمة */
export const HUBS: Record<HubKey, { label: string; icon: LucideIcon }> = {
  "publish-tools": { label: "أدوات النشر", icon: LayoutGrid },
  "site-content": { label: "محتوى الموقع", icon: PanelsTopLeft },
  admin: { label: "الإدارة", icon: Shield },
};

/** كل صفحات اللوحة بترتيبها (القائمة، البحث السريع، وعنوان الصفحة) */
export const ADMIN_NAV: NavItem[] = [
  // الرئيسية
  { href: "/admin", label: "نظرة عامة", icon: Home, group: "home", keywords: "overview dashboard" },
  { href: "/admin/review", label: "المراجعة والموافقات", icon: Hourglass, group: "home", badge: "pending", keywords: "review approval موافقة" },
  { href: "/admin/flow", label: "التدفق والسجل", icon: Workflow, group: "home", badge: "failed", keywords: "flow log سجل" },
  // السوق
  { href: "/admin/newsroom", label: "الأخبار والأجندة", icon: Newspaper, group: "market", keywords: "news agenda calendar أجندة غرفة" },
  { href: "/admin/favorites", label: "المهم", icon: Star, group: "market", keywords: "favorites starred مفضلة مهمة نجمة" },
  { href: "/admin/alerts", label: "تنبيهات الأسعار", icon: Bell, group: "market", keywords: "price alerts سعر" },
  // التداول
  { href: "/admin/strategies", label: "الاستراتيجيات", icon: Bot, group: "trading", tech: true, keywords: "strategies backtest بوتات التحليل اختبار" },
  { href: "/admin/signals", label: "التوصيات والأداء", icon: LineChart, group: "trading", keywords: "signals performance أداء" },
  { href: "/admin/mt5", label: "حسابات التداول (MT5)", icon: CandlestickChart, group: "trading", tech: true, keywords: "mt5 metatrader منصة صفقات ربط" },
  // النشر
  { href: "/admin/compose", label: "منشور جديد", icon: PenSquare, group: "publish", hidden: true, keywords: "post new compose كتابة" },
  { href: "/admin/calendar", label: "تقويم النشر", icon: CalendarDays, group: "publish", keywords: "calendar schedule جدولة تقويم المحتوى" },
  { href: "/admin/articles", label: "المقالات", icon: BookOpen, group: "publish", keywords: "blog articles مدونة مقالات" },
  { href: "/admin/rules", label: "القواعد والقوالب", icon: GitBranch, group: "publish", hub: "publish-tools", tech: true, keywords: "rules policy templates سياسة كلمات" },
  { href: "/admin/media", label: "مكتبة الصور", icon: Image, group: "publish", hub: "publish-tools", tech: true, keywords: "media images صور" },
  // الموقع والعملاء
  { href: "/admin/site", label: "محتوى الموقع", icon: PanelsTopLeft, group: "site", hub: "site-content", keywords: "content texts sections cms نصوص أقسام ترتيب محتوى الموقع" },
  { href: "/admin/contact", label: "الروابط والتواصل", icon: Contact, group: "site", hub: "site-content", keywords: "contact whatsapp telegram email broker referral واتساب بريد وسيط إحالة تواصل قناة" },
  { href: "/admin/crm", label: "العملاء والأعضاء", icon: UsersRound, group: "site", badge: "leads", keywords: "crm leads members إحالة" },
  { href: "/admin/analytics", label: "التحليلات", icon: Gauge, group: "site", keywords: "performance stats funnel conversion links clicks أداء إحصائيات أقسام تحويل روابط نقرات" },
  // الإدارة
  { href: "/admin/settings", label: "الإعدادات", icon: Settings, group: "manage", keywords: "settings destinations sources مصادر أماكن قنوات" },
  { href: "/admin/system", label: "صحة النظام", icon: Activity, group: "manage", hub: "admin", keywords: "system health status حالة سيرفر" },
  { href: "/admin/activity", label: "سجل النشاط", icon: FileClock, group: "manage", hub: "admin", tech: true, keywords: "activity audit نشاط" },
  { href: "/admin/backup", label: "النسخ الاحتياطي", icon: DatabaseBackup, group: "manage", hub: "admin", tech: true, adminOnly: true, keywords: "backup restore نسخة" },
  { href: "/admin/team", label: "الفريق", icon: Users, group: "manage", hub: "admin", adminOnly: true, keywords: "team roles أدوار" },
];

export const QUICK_ACTIONS = [
  { href: "/admin/compose", label: "اكتب منشوراً جديداً", icon: PenSquare },
  { href: "/admin/signals#new", label: "أرسل توصية", icon: BarChart3 },
  { href: "/admin/review", label: "راجع المنشورات المعلّقة", icon: Inbox },
  { href: "/admin/system", label: "شغّل المهام الآن", icon: ShieldCheck },
];
