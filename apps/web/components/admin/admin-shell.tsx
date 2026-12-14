"use client";

import { Bell, BookOpen, ChevronDown, ExternalLink, LineChart, LogOut, Menu, PenSquare, Plus, Search, Settings, BellRing, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { savePrefsAction } from "@/app/admin/_actions/layout";
import { signOut } from "@/app/(panel)/login/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_KEY } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { ADMIN_NAV, HUBS, NAV_GROUPS, type HubKey, type NavGroup, type NavItem } from "./nav";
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
  { href: "/admin/alerts", label: "تنبيه سعر", icon: BellRing },
];

const FOLD_KEY = "qfx-admin-folded";
const FOLD_EVENT = "qfx-admin-folded";
const readFold = () => {
  try {
    return localStorage.getItem(FOLD_KEY) || "[]";
  } catch {
    return "[]";
  }
};
const subscribeFold = (cb: () => void) => {
  window.addEventListener(FOLD_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(FOLD_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

interface SideLink {
  key: string;
  href: string;
  label: string;
  icon: NavItem["icon"];
  n: number;
  bad: boolean;
  on: boolean;
}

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
  const currentGroup = NAV_GROUPS.find((g) => g.key === current?.group);

  // الأقسام المطوية بالقائمة (لكل جهاز)
  const foldedRaw = useSyncExternalStore(subscribeFold, readFold, () => "[]");
  const folded = useMemo(() => {
    try {
      return new Set(JSON.parse(foldedRaw) as NavGroup[]);
    } catch {
      return new Set<NavGroup>();
    }
  }, [foldedRaw]);
  const toggleFold = (g: NavGroup) => {
    const next = new Set(folded);
    if (next.has(g)) next.delete(g);
    else next.add(g);
    try {
      localStorage.setItem(FOLD_KEY, JSON.stringify([...next]));
    } catch {
      /* التخزين غير متاح */
    }
    window.dispatchEvent(new Event(FOLD_EVENT));
  };

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setNavOpen(false);
    setBellOpen(false);
    setCreateOpen(false);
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
  // روابط القسم: الصفحات المنفردة + رابط واحد لكل مجموعة صفحات (HUB) يفتح أول صفحة متاحة منها
  const groupLinks = (g: NavGroup): SideLink[] => {
    const out: SideLink[] = [];
    const seen = new Set<HubKey>();
    for (const i of items) {
      if (i.group !== g || i.hidden) continue;
      if (!i.hub) {
        out.push({ key: i.href, href: i.href, label: i.label, icon: i.icon, n: badgeOf(i.badge), bad: i.badge === "failed", on: i === current });
        continue;
      }
      if (seen.has(i.hub)) continue;
      seen.add(i.hub);
      const pages = items.filter((x) => x.hub === i.hub);
      out.push({ key: i.hub, href: pages[0].href, label: HUBS[i.hub].label, icon: HUBS[i.hub].icon, n: 0, bad: false, on: current?.hub === i.hub });
    }
    return out;
  };
  const hubPages: NavItem[] = current?.hub ? all.filter((i) => i.hub === current.hub && (!simpleMode || !i.tech || i === current)) : [];

  const toggleSimple = () => {
    const next = !simpleMode;
    setSimpleMode(next);
    startPrefs(async () => {
      await savePrefsAction({ simple: next });
    });
  };

  const sidebar = (
    <nav className="flex h-full flex-col gap-3 overflow-y-auto p-4" aria-label="قائمة اللوحة">
      <Link href="/admin" className="mb-1 flex items-center gap-2.5 px-1 text-lg font-black">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-[11px] text-primary-foreground shadow-sm">QFX</span>
        <span className="text-primary">لوحة الإدارة</span>
      </Link>

      {/* إنشاء جديد: قائمة واحدة لكل شيء يُنشأ */}
      <div className="relative" ref={createRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={createOpen}
          onClick={() => setCreateOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          <span className="flex items-center gap-2">
            <Plus className="h-4 w-4" /> إنشاء جديد
          </span>
          <ChevronDown className={cn("h-4 w-4 transition-transform", createOpen && "rotate-180")} />
        </button>
        {createOpen && (
          <ul role="menu" className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-xl border border-border bg-card py-1 shadow-xl">
            {CREATE.map((c) => (
              <li key={c.href} role="none">
                <Link role="menuitem" href={c.href} className="flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-secondary">
                  <c.icon className="h-4 w-4 text-primary" /> {c.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* كل الأقسام تحت بعض، وكل قسم ينطوي */}
      <div className="space-y-1">
        {NAV_GROUPS.map((g) => {
          const links = groupLinks(g.key);
          if (!links.length) return null;
          const closed = folded.has(g.key) && !links.some((l) => l.on);
          return (
            <div key={g.key} className="pt-1">
              <button
                type="button"
                onClick={() => toggleFold(g.key)}
                aria-expanded={!closed}
                className="flex w-full items-center justify-between px-3 pb-1 pt-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                {g.label}
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", closed && "rotate-90")} />
              </button>
              {!closed && (
                <ul className="space-y-0.5">
                  {links.map((l) => (
                    <li key={l.key}>
                      <Link
                        href={l.href}
                        aria-current={l.on ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                          l.on ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-card hover:text-foreground",
                        )}
                      >
                        <l.icon className="h-[18px] w-[18px] shrink-0" />
                        {l.label}
                        {l.n > 0 && (
                          <span className={cn("num ms-auto rounded-full px-1.5 text-[10px] font-bold", l.bad ? "bg-destructive/20 text-destructive" : "bg-primary/20 text-primary")}>{l.n}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-auto space-y-1 border-t border-border pt-3 text-sm">
        <div className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
          <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-semibold">{user}</span>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold">{roleLabel}</span>
        </div>
        <button
          type="button"
          onClick={toggleSimple}
          aria-pressed={simpleMode}
          title="يخفي الصفحات التقنية (القواعد، الصور، MT5، السجلات...) من القائمة"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <span className={cn("relative h-4 w-7 shrink-0 rounded-full transition-colors", simpleMode ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600")}>
            <span className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", simpleMode ? "inset-s-3.5" : "inset-s-0.5")} />
          </span>
          الوضع البسيط
        </button>
        <Link
          href="/admin/settings"
          className={cn("flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-card", isActive("/admin/settings") ? "text-primary" : "text-muted-foreground hover:text-foreground")}
        >
          <Settings className="h-[18px] w-[18px]" /> الإعدادات
        </Link>
        <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-card hover:text-foreground">
          <ExternalLink className="h-[18px] w-[18px]" /> عرض الموقع
        </Link>
        {!demo && (
          <form action={signOut}>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
              <LogOut className="h-[18px] w-[18px]" /> خروج
            </button>
          </form>
        )}
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-e border-border bg-secondary/40 lg:block">{sidebar}</aside>

      {navOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal aria-label="قائمة اللوحة">
          <div className="absolute inset-0 bg-black/60" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 inset-s-0 w-80 max-w-[88vw] border-e border-border bg-background">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="glass sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-border px-4 py-2 lg:px-8">
          <button className="lg:hidden" aria-label="القائمة" onClick={() => setNavOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          {/* عنوان الصفحة ووصفها (PageHeader يضعها هنا على الشاشات الكبيرة) */}
          <div className="hidden min-w-0 flex-1 lg:block">
            {currentGroup && <p className="text-[11px] text-muted-foreground">{currentGroup.label}</p>}
            <div id="admin-page-head" className="peer" />
            <h1 className="hidden truncate text-lg font-bold peer-empty:block">{current?.label ?? "لوحة الإدارة"}</h1>
          </div>
          <p className="min-w-0 flex-1 truncate font-bold lg:hidden">{current?.label ?? "لوحة الإدارة"}</p>
          <div id="admin-page-actions" className="hidden shrink-0 flex-wrap items-center justify-end gap-2 lg:flex" />
          <div className="flex shrink-0 items-center gap-1.5">
            {/* حالة النشر التلقائي: أخضر = شغال، أحمر = متوقف (يُغيَّر من الإعدادات ← عام) */}
            <Link
              href="/admin/settings#general"
              title={paused ? "النشر التلقائي متوقف — اضغط للتشغيل من الإعدادات" : "البوت ينشر تلقائياً — يمكن إيقافه من الإعدادات"}
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold",
                paused ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success",
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", paused ? "bg-destructive" : "bg-success shadow-[0_0_0_3px] shadow-success/20")} />
              <span className="hidden sm:inline">{paused ? "النشر متوقف" : "النشر شغال"}</span>
            </Link>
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
        <main className="mx-auto max-w-[1400px] p-4 md:p-6 lg:p-8">
          {hubPages.length > 1 && (
            <nav aria-label="أقسام الصفحة" className="-mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border px-4 md:mx-0 md:px-0">
              {hubPages.map((t) => {
                const on = t === current;
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
                      on ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <t.icon className="h-4 w-4" /> {t.label}
                  </Link>
                );
              })}
            </nav>
          )}
          {children}
        </main>
      </div>

      <Toaster />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} isAdmin={isAdmin} />
    </div>
  );
}
