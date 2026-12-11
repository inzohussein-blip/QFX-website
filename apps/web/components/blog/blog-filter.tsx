"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

function Inner({ cats, children }: { cats: string[]; children: ReactNode }) {
  const params = useSearchParams();
  const fromUrl = params.get("c") ?? "";
  const [active, setActive] = useState(fromUrl);
  // التصنيف في الرابط تغيّر (رجوع/رابط مباشر) — يُحدَّث أثناء الرسم بدل effect
  const [prevUrl, setPrevUrl] = useState(fromUrl);
  if (prevUrl !== fromUrl) {
    setPrevUrl(fromUrl);
    setActive(fromUrl);
  }

  const pick = (k: string) => {
    setActive(k);
    // تحديث الرابط دون طلب للخادم (الصفحة ثابتة وتُرشَّح في المتصفح)
    const url = k ? `/blog?c=${encodeURIComponent(k)}` : "/blog";
    window.history.replaceState(null, "", url);
  };

  const safe = active.replace(/["\\]/g, "");
  return (
    <div className="blog-root space-y-10" data-active={active}>
      {safe && <style>{`.blog-root [data-cat]:not([data-cat="${safe}"]){display:none}`}</style>}
      {cats.length > 1 && (
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {[["", "الكل"], ...cats.map((x) => [x, x])].map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => pick(k)}
              aria-pressed={active === k}
              className={cn("h-9 shrink-0 rounded-pill px-4 text-sm font-semibold", active === k ? "bg-foreground text-background" : "bg-secondary")}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

/** ترشيح التصنيفات في المتصفح حتى تبقى /blog صفحة ثابتة (لا تُرسم على الخادم لكل ?c=) */
export function BlogFilter({ cats, children }: { cats: string[]; children: ReactNode }) {
  return (
    <Suspense fallback={<div className="blog-root space-y-10" data-active="">{children}</div>}>
      <Inner cats={cats}>{children}</Inner>
    </Suspense>
  );
}
