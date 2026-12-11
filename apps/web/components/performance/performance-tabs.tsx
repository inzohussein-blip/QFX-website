import Link from "next/link";
import { cn } from "@/lib/utils";

/** تبديل بين سجل التوصيات وسجل خدمة النسخ */
export function PerformanceTabs({ active }: { active: "signals" | "copy" }) {
  const tabs = [
    { key: "signals", href: "/performance", label: "التوصيات" },
    { key: "copy", href: "/performance/copy", label: "خدمة النسخ" },
  ] as const;
  return (
    <nav aria-label="نوع السجل" className="inline-flex rounded-pill bg-surface p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-pill px-5 text-sm font-semibold transition-colors",
            active === t.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
