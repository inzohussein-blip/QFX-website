"use client";

import { BookOpen, ChevronLeft, CircleHelp, Copy, LineChart, Menu, Newspaper, Search, Send, Signal, Star, UserRound, Wrench, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { InstallMenuButton } from "@/components/pwa/install";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { useSiteLinks } from "@/components/site-links-provider";
import { useUser } from "@/lib/use-user";
import { cn } from "@/lib/utils";
import { openSymbolSearch, SymbolSearch } from "./symbol-search";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex shrink-0 items-center gap-2", className)} aria-label="QFX الرئيسية">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <rect width="34" height="34" rx="9" className="fill-panel stroke-border" strokeWidth="1" />
        <path d="M8 22.5 L14 15.5 L18.5 19.5 L26 10.5" fill="none" stroke="hsl(var(--hero-accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="26" cy="10.5" r="2.4" fill="hsl(var(--hero-accent))" />
      </svg>
      <span className="text-[22px] font-black tracking-tight" dir="ltr">QFX</span>
    </Link>
  );
}

const NAV = [
  { href: "/markets", label: "الأسواق" },
  { href: "/signals", label: "التوصيات" },
  { href: "/feed", label: "الأفكار والأخبار" },
  { href: "/blog", label: "المقالات" },
  { href: "/tools", label: "الأدوات" },
  { href: "/how-it-works", label: "كيف نعمل" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }
  const user = useUser();
  const account = user ? { href: "/account", label: user.id } : { href: "/account", label: "احصل على رقمك" };

  return (
    <>
      <header className="site-header sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/85">
        <div className="container flex h-16 items-center gap-4">
          <Logo />
          {/* شريط البحث الكبير */}
          <button
            onClick={openSymbolSearch}
            className="hidden h-11 min-w-0 max-w-[340px] flex-1 items-center gap-2.5 rounded-pill bg-secondary px-4 text-[15px] text-muted-foreground transition-colors hover:bg-input/60 md:flex"
          >
            <Search className="h-[18px] w-[18px]" />
            بحث
            <kbd className="num ms-auto rounded border border-input bg-background px-1.5 text-[11px]">Ctrl K</kbd>
          </button>
          <nav className="hidden items-center lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors hover:bg-secondary",
                  pathname.startsWith(n.href) ? "text-primary" : "text-foreground",
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1.5">
            <button onClick={openSymbolSearch} className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary md:hidden" aria-label="بحث">
              <Search className="h-5 w-5" />
            </button>
            <ThemeToggle className="hidden sm:grid" />
            {user !== undefined && (
              <Link href={account.href} className="hidden h-11 w-11 place-items-center rounded-full hover:bg-secondary sm:grid" aria-label={account.label} title={account.label}>
                <UserRound className="h-5 w-5" />
              </Link>
            )}
            <Link href="/#join" className={cn(buttonVariants({ size: "pill" }), "hidden h-10 sm:inline-flex")}>
              ابدأ الآن
            </Link>
            <button className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary lg:hidden" aria-label="القائمة" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>
      {open && <MobileDrawer onClose={() => setOpen(false)} account={account} />}
      <SymbolSearch />
    </>
  );
}

const DRAWER: [string, string, LucideIcon][] = [
  ["/markets", "الأسواق", Star],
  ["/signals", "التوصيات", Signal],
  ["/performance", "سجل الأداء", LineChart],
  ["/performance/copy", "أداء خدمة النسخ", Copy],
  ["/feed", "الأفكار والأخبار", Newspaper],
  ["/blog", "المقالات", BookOpen],
  ["/tools", "الأدوات", Wrench],
  ["/how-it-works", "كيف نعمل", CircleHelp],
];

/** القائمة الجانبية (الجوال والتابلت): تنزلق من جهة البداية وتغلق بالخلفية أو Esc */
function MobileDrawer({ onClose, account }: { onClose: () => void; account: { href: string; label: string } }) {
  const links = useSiteLinks();
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  const items: [string, string, LucideIcon][] = [...DRAWER, [account.href, account.label, UserRound]];
  return (
    <div className="fixed inset-0 z-70 lg:hidden" role="dialog" aria-modal aria-label="القائمة">
      <div className="drawer-backdrop absolute inset-0 bg-black/45" onClick={onClose} />
      <aside className="pt-safe pb-safe absolute inset-y-0 start-0 flex w-[84%] max-w-[340px] flex-col overflow-y-auto bg-background shadow-2xl drawer-panel">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Logo />
          <button onClick={onClose} aria-label="إغلاق" className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-2 p-4">
          <a
            href={links.joinHref}
            target="_blank"
            rel="noopener sponsored"
            onClick={onClose}
            className="flex min-h-12 items-center justify-between rounded-xl bg-primary px-4 py-3 text-[16px] font-bold text-primary-foreground"
          >
            افتح حسابك عبر الوكالة
            <ChevronLeft className="h-5 w-5" />
          </a>
          <InstallMenuButton onDone={onClose} />
        </div>
        <nav className="flex-1 px-2">
          {items.map(([href, label, Icon]) => {
            const on = href === "/" ? pathname === "/" : pathname === href || (pathname.startsWith(`${href}/`) && href !== "/performance");
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                className={cn("flex min-h-12 items-center gap-3 rounded-xl px-3 text-[16px] font-semibold hover:bg-secondary", on && "bg-secondary text-primary")}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-2 space-y-1 border-t border-border p-4">
          {links.telegramUrl && (
            <a href={links.telegramUrl} target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 text-[15px] font-semibold text-primary">
              <Send className="h-[18px] w-[18px]" />
              قناة تيليجرام
            </a>
          )}
          <div className="theme-toggle flex min-h-11 items-center justify-between text-[15px]">
            الوضع الداكن
            <ThemeToggle />
          </div>
        </div>
      </aside>
    </div>
  );
}
