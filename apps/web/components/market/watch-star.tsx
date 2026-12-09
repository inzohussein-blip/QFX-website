"use client";

import { Star } from "lucide-react";
import { syncWatchlistAction } from "@/app/(site)/account/actions";
import { hasSession, useWatchlist } from "@/lib/watchlist";
import { cn } from "@/lib/utils";

const sync = (list: string[]) => {
  if (hasSession()) void syncWatchlistAction(list);
};

/** نجمة «أضف لقائمتي» — تُحفظ في المتصفح، وتُزامن مع الحساب إن كان مسجّلاً */
export function WatchStar({ symbol, className }: { symbol: string; className?: string }) {
  const { has, toggle } = useWatchlist(sync);
  const on = has(symbol);
  return (
    <button
      type="button"
      onClick={() => toggle(symbol)}
      aria-pressed={on}
      title={on ? "إزالة من قائمتي" : "أضف لقائمتي"}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-pill border border-border px-3 text-[13px] font-semibold transition-colors hover:bg-secondary", on && "border-transparent bg-secondary", className)}
    >
      <Star className={cn("h-4 w-4", on ? "fill-[#F5A623] text-[#F5A623]" : "text-muted-foreground")} />
      {on ? "في قائمتي" : "متابعة"}
    </button>
  );
}
