"use client";

import { Search, X } from "lucide-react";
import { useState } from "react";

/**
 * بحث داخل صفحة الإعدادات (مثل لوحة fx-partners): يُبقي ظاهراً فقط الأقسام التي يرد فيها النص،
 * ويخفي عنوان المجموعة إذا لم يبقَ تحته شيء. لا يغيّر أي قيمة.
 */
export function SettingsSearch() {
  const [q, setQ] = useState("");
  const [empty, setEmpty] = useState(false);

  const apply = (text: string) => {
    setQ(text);
    const t = text.trim().toLowerCase();
    const root = document.querySelector("[data-settings-root]");
    if (!root) return;
    let shown = 0;
    root.querySelectorAll<HTMLElement>("[data-settings-group]").forEach((group) => {
      let inGroup = 0;
      group.querySelectorAll<HTMLElement>("[data-section]").forEach((sec) => {
        const hit = !t || (sec.textContent ?? "").toLowerCase().includes(t);
        sec.hidden = !hit;
        if (hit) inGroup++;
      });
      group.hidden = inGroup === 0;
      shown += inGroup;
    });
    setEmpty(Boolean(t) && shown === 0);
  };

  return (
    <div className="mb-4">
      <label className="relative block">
        <span className="sr-only">ابحث بالإعدادات</span>
        <Search className="pointer-events-none absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => apply(e.target.value)}
          placeholder="ابحث بالإعدادات… مثلاً: القنوات، التحيات، الأخبار"
          className="h-11 w-full rounded-xl border border-border bg-card ps-10 pe-10 text-sm shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        />
        {q && (
          <button type="button" aria-label="مسح البحث" onClick={() => apply("")} className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      {empty && <p className="mt-3 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لا يوجد إعداد بهذا الاسم.</p>}
    </div>
  );
}
