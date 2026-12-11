"use client";

import { Star } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleStarAction } from "@/app/admin/_actions/posts";
import { cn } from "@/lib/utils";
import { emitToast } from "./toaster";

/** نجمة المفضلة (تتبدل فوراً، وترجع إذا فشل الحفظ) */
export function StarButton({ id, starred, disabled, className }: { id: string; starred: boolean; disabled?: boolean; className?: string }) {
  const [on, setOn] = useState(starred);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={disabled || pending}
      aria-pressed={on}
      aria-label={on ? "شيل من المفضلة" : "أضف للمفضلة"}
      title={on ? "شيل من المفضلة" : "أضف للمفضلة"}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          const r = await toggleStarAction(id, next);
          if (!r.ok) {
            setOn(!next);
            emitToast(false, r.message);
          }
        });
      }}
      className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors hover:bg-secondary disabled:opacity-50", on ? "text-gold" : "text-muted-foreground/50 hover:text-gold", className)}
    >
      <Star className={cn("h-4 w-4", on && "fill-current")} />
    </button>
  );
}
