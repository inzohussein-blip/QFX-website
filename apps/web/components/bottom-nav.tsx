"use client";

import { House, LineChart, Signal, Star, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

type Tab = { href: string; label: string; icon: LucideIcon; active: (path: string) => boolean };

/** خمسة أقسام ثابتة؛ الروابط الثانوية في القائمة الجانبية (زر القائمة في الهيدر) */
const TABS: Tab[] = [
  { href: "/", label: "الرئيسية", icon: House, active: (p) => p === "/" },
  { href: "/markets", label: "الأسواق", icon: Star, active: (p) => p.startsWith("/markets") },
  { href: "/signals", label: "التوصيات", icon: Signal, active: (p) => p.startsWith("/signals") },
  { href: "/performance", label: "الأداء", icon: LineChart, active: (p) => p.startsWith("/performance") },
  { href: "/account", label: "حسابي", icon: UserRound, active: (p) => p.startsWith("/account") },
];

/** شريط تبويبات سفلي بأسلوب تطبيقات التداول على الجوال */
function Tabs() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  // وضع الشارت بملء الشاشة على الجوال يأخذ الشاشة كلها
  if (pathname.startsWith("/admin") || view === "chart") return null;

  return (
    <nav className="app-tabbar pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-sm md:hidden" aria-label="التنقل السفلي">
      <ul className="grid h-14 grid-cols-5">
        {TABS.map(({ href, label, icon: Icon, active }) => {
          const on = active(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn("relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", on ? "text-primary" : "text-muted-foreground")}
              >
                {on && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary" />}
                <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.2 : 1.7} fill={on && Icon === Star ? "currentColor" : "none"} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  return (
    <Suspense>
      <Tabs />
    </Suspense>
  );
}
