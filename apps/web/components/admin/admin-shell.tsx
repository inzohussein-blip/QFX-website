"use client";

import { Bell, BookOpen, ChevronDown, ExternalLink, Home, Inbox, LineChart, LogOut, Menu, PenSquare, Plus, Search, Settings, BellRing, Workflow, X, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { savePrefsAction } from "@/app/admin/_actions/layout";
import { signOut } from "@/app/(site)/login/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_KEY } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { ADMIN_NAV, NAV_GROUPS, type NavGroup } from "./nav";
import { PushToggle } from "./push-toggle";
import { Toaster } from "./toaster";

export interface ShellCounts {
  pending: number;
  failed: number;
  leads: number;
  tasksFailing: number;
}

export interface ShellNotification {
  href: string;
  text: string;
  tone: "info" | "warn" | "bad";
}

const CREATE = [
  { href: "/admin/compose", label: "منشور جديد", icon: PenSquare },
  { href: "/admin/signals#new", label: "توصية", icon: LineChart },
  { href: "/admin/articles/new", label: "مقال", icon: BookOpen },
  { href: "/admin/scenarios", label: "سيناريو", icon: Zap },
  { href: "/admin/alerts", label: "تنبيه سعر", icon: BellRing },
];

export function AdminShell({
  children,
  user,
  roleLabel,
  isAdmin,
  demo,
  counts,
  notifications,
  paused,
  simple,
}: {
  children: React.ReactNode;
  user: string;
  roleLabel: string;
  isAdmin: boolean;
  demo: boolean;
  counts: ShellCounts;
  notifications: ShellNotification[];
  paused: boolean;
  simple: boolean;
}) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [simpleMode, setSimpleMode] = useState(simple);
  const [, startPrefs] = useTransition();
  const all = ADMIN_NAV.filter((n) => !n.adminOnly || isAdmin);
  const items = all.filter((n) => !simpleMode || !n.tech);

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
  // الصفحة الحالية: صاحبة أطول رابط يطابق العنوان (حتى لو كانت مخفية بالوضع البسيط)
  const current = [...all].sort((x, y) => y.href.length - x.href.length).find((i) => isActive(i.href));
  const group: NavGroup = current?.group ?? "publish";
  // القسم المعروض بالقائمة الجانبية: يتبدل بدون انتقال، ويرجع للحالي عند فتح صفحة
  const [view, setView] = useState<NavGroup>(group);

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setNavOpen(false);
    setBellOpen(false);
    setCreateOpen(false);
    setView(group);
  }

  // اللوحة تبقى على الثيم المؤسسي (فاتح/داكن حسب اختيار المستخدم) مهما كان ثيم الموقع
  useEffect(() => {
    const d = document.documentElement;
    const prevTheme = d.getAttribute("data-theme");
    const prevDark = d.classList.contains("dark");
    let wantDark = false;
    try {
      wantDark = localStorage.getItem(THEME_KEY) === "dark";
    } catch {
      /* التخزين غير متاح */
    }
    d.setAttribute("data-theme", "institutional");
    d.classList.toggle("dark", wantDark);
    return () => {
      if (prevTheme) d.setAttribute("data-theme", prevTheme);
      d.classList.toggle("dark", prevDark);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const createRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!createOpen) return;
    const close = (e: MouseEvent) => {
      if (!createRef.current?.contains(e.target as Node)) setCreateOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [createOpen]);

  const badgeOf = (b?: string) => (b === "pending" ? counts.pending : b === "failed" ? counts.failed : b === "leads" ? counts.leads : 0);
  const groupItems = (g: NavGroup) => items.filter((i) => i.group === g);
  const groupBadge = (g: NavGroup) => groupItems(g).reduce((n, i) => n + badgeOf(i.badge), 0);
  const viewGroup = NAV_GROUPS.find((g) => g.key === view) ?? NAV_GROUPS[0];

  const toggleSimple = () => {
    const next = !simpleMode;
    setSimpleMode(next);
    startPrefs(async () => {
      await savePrefsAction({ simple: next });
    });
  };

  const sidebar = (
    <nav className="flex h-full flex-col gap-4 overflow-y-auto p-4" aria-label="قائمة اللوحة">
      <Link href="/admin" className="flex items-center gap-2.5 px-1 text-lg font-black">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-xs text-primary-foreground shadow-sm">QFX</span>
        <span className="text-primary">لوحة النشر</span>
      </Link>

      {/* الأقسام الخمسة: أيقونة فوق الاسم */}
      <div className="grid grid-cols-5 gap-1 rounded-xl bg-secondary p-1" role="tablist" aria-label="أقسام اللوحة">
        {NAV_GROUPS.map((g) => {
          const n = groupBadge(g.key);
          const on = g.key === view;
          return (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={on}
              title={g.label}
              onClick={() => setView(g.key)}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-[11px] transition-colors",
                on ? "bg-card font-semibold text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <g.icon className="h-4 w-4" />
              <span className="max-w-full truncate">{g.short}</span>
              {n > 0 && (
                <span className="num absolute top-0.5 inset-e-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-primary px-0.5 text-[9px] font-bold text-primary-foreground">
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* إنشاء جديد */}
      <div className="relative" ref={createRef}>
        <div className="flex overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Link href="/admin/compose" className="flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-semibold hover:bg-black/10">
            <Plus className="h-4 w-4" /> إنشاء جديد
          </Link>
          <button type="button" aria-label="خيارات الإنشاء" aria-expanded={createOpen} onClick={() => setCreateOpen((v) => !v)} className="border-s border-white/20 px-3 hover:bg-black/10">
            <ChevronDown className={cn("h-4 w-4 transition-transform", createOpen && "rotate-180")} />
          </button>
        </div>
        {createOpen && (
          <ul className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-xl border border-border bg-card py-1 shadow-xl">
            {CREATE.map((c) => (
              <li key={c.href}>
                <Link href={c.href} className="flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-secondary">
                  <c.icon className="h-4 w-4 text-primary" /> {c.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* صفحات القسم المعروض */}
      <div>
        <p className="mb-1.5 px-2 text-[11px] font-semibold text-muted-foreground">{viewGroup.label}</p>
        <ul className="space-y-0.5">
          {groupItems(view).map((i) => {
            const n = badgeOf(i.badge);
            const on = i === current;
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                    on ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                  )}
                >
                  <i.icon className="h-[18px] w-[18px]" />
                  {i.label}
                  {n > 0 && (
                    <span className={cn("num ms-auto rounded-full px-1.5 text-[10px] font-bold", i.badge === "failed" ? "bg-destructive/20 text-destructive" : "bg-primary/20 text-primary")}>{n}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-auto space-y-1 border-t border-border pt-3 text-sm">
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-semibold">{user}</span>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold">{roleLabel}</span>
        </div>
        <button
          type="button"
          onClick={toggleSimple}
          aria-pressed={simpleMode}
          title="يخفي الصفحات التقنية (القواعد، السيناريوهات، MT5، السجلات...) من القائمة"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
        >
          <span className={cn("relative h-4 w-7 shrink-0 rounded-full transition-colors", simpleMode ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600")}>
            <span className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", simpleMode ? "inset-s-3.5" : "inset-s-0.5")} />
          </span>
          الوضع البسيط
        </button>
        <Link
          href="/admin/settings"
          className={cn("flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-secondary/70", isActive("/admin/settings") ? "text-primary" : "text-muted-foreground hover:text-foreground")}
        >
          <Settings className="h-[18px] w-[18px]" /> الإعدادات
        </Link>
        <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-secondary/70 hover:text-foreground">
          <ExternalLink className="h-[18px] w-[18px]" /> عرض الموقع
        </Link>
        {!demo && (
          <form action={signOut}>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-secondary/70 hover:text-foreground">
              <LogOut className="h-[18px] w-[18px]" /> خروج
            </button>
          </form>
        )}
      </div>
    </nav>
  );

  const quick = [
    { href: "/admin", label: "الرئيسية", icon: Home, n: 0, main: false },
    { href: "/admin/review", label: "المراجعة", icon: Inbox, n: counts.pending, main: false },
    { href: "/admin/compose", label: "منشور", icon: Plus, n: 0, main: true },
    { href: "/admin/flow", label: "السجل", icon: Workflow, n: counts.failed, main: false },
  ];

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-e border-border bg-card lg:block">{sidebar}</aside>

      {navOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-black/60" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 inset-s-0 w-80 max-w-[88vw] border-e border-border bg-card">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="glass sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-border px-4 py-2 lg:px-8">
          <button className="lg:hidden" aria-label="القائمة" onClick={() => setNavOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          {/* عنوان الصفحة ووصفها (PageHeader يضعها هنا على الشاشات الكبيرة) */}
          <div className="hidden min-w-0 flex-1 lg:block">
            <div id="admin-page-head" className="peer" />
            <h1 className="hidden truncate text-lg font-bold peer-empty:block">{current?.label ?? "لوحة الإدارة"}</h1>
          </div>
          <p className="min-w-0 flex-1 truncate font-bold lg:hidden">{current?.label ?? "لوحة الإدارة"}</p>
          {paused && (
            <Link href="/admin/settings#general" className="shrink-0 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
              ⏸ <span className="hidden sm:inline">النشر التلقائي متوقف</span>
            </Link>
          )}
          <div id="admin-page-actions" className="hidden shrink-0 flex-wrap items-center justify-end gap-2 lg:flex" />
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden w-48 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground hover:text-foreground xl:flex"
            >
              <Search className="h-4 w-4" />
              بحث سريع
              <kbd className="num ms-auto rounded border border-border px-1.5 text-[10px]">Ctrl K</kbd>
            </button>
            <button onClick={() => setPaletteOpen(true)} className="rounded-md p-2 text-muted-foreground hover:bg-secondary xl:hidden" aria-label="بحث">
              <Search className="h-5 w-5" />
            </button>
            <div className="relative">
              <button
                onClick={() => setBellOpen((v) => !v)}
                className="relative rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="الإشعارات"
                aria-expanded={bellOpen}
              >
                <Bell className="h-5 w-5" />
                {notifications.length > 0 && (
                  <span className="num absolute -top-0.5 inset-e-0 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-on-destructive">
                    {notifications.length > 9 ? "+9" : notifications.length}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute inset-e-0 top-11 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-2xl">
                  <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm font-semibold">
                    الإشعارات
                    <button onClick={() => setBellOpen(false)} aria-label="إغلاق">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <ul className="max-h-80 overflow-y-auto">
                    {notifications.map((n, i) => (
                      <li key={i}>
                        <Link href={n.href} className="flex gap-2 border-b border-border/60 px-4 py-3 text-sm last:border-0 hover:bg-secondary">
                          <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.tone === "bad" ? "bg-destructive" : n.tone === "warn" ? "bg-gold" : "bg-primary")} />
                          {n.text}
                        </Link>
                      </li>
                    ))}
                    {!notifications.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">لا شيء جديد 👌</li>}
                  </ul>
                  <PushToggle />
                </div>
              )}
            </div>
            <ThemeToggle />
          </div>
        </header>
        {demo && (
          <div className="border-b border-gold/30 bg-gold/10 px-4 py-2 text-center text-xs text-gold">
            وضع المعاينة: بيانات توضيحية والتعديلات لا تُحفظ دائماً — اربط قاعدة البيانات (DATABASE_URL) وخدمة البوت لتفعيل اللوحة الحقيقية.
          </div>
        )}
        <main className="mx-auto max-w-[1400px] p-4 pb-24 md:p-6 md:pb-24 lg:p-8">{children}</main>
      </div>

      {/* شريط سريع على الجوال */}
      <nav aria-label="شريط سريع" className="glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border pb-[env(safe-area-inset-bottom)] lg:hidden">
        {quick.map((q) => (
          <Link key={q.href} href={q.href} className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[10.5px]", isActive(q.href) ? "text-primary" : "text-muted-foreground")}>
            {q.main ? (
              <span className="-mt-5 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <q.icon className="h-5 w-5" />
              </span>
            ) : (
              <q.icon className="h-5 w-5" />
            )}
            {q.label}
            {q.n > 0 && <span className="num absolute top-1 left-1/2 ms-2 rounded-full bg-destructive px-1 text-[9px] font-bold text-on-destructive">{q.n}</span>}
          </Link>
        ))}
        <button type="button" onClick={() => setNavOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10.5px] text-muted-foreground">
          <Menu className="h-5 w-5" /> القائمة
        </button>
      </nav>

      <Toaster />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} isAdmin={isAdmin} />
    </div>
  );
}
