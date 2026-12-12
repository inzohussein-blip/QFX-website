"use client";

import { LineChart, Percent, ShieldCheck, Sparkles, Users } from "lucide-react";
import { EditableText, useSiteContent } from "@/components/site-editor/editor";

const ICONS = [ShieldCheck, Percent, LineChart, Users, Sparkles];

/** بطاقات «لماذا QFX» — النصوص من محتوى الموقع */
export function WhyGrid() {
  const { content } = useSiteContent();
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {content.why.map((w, i) => {
        const Icon = ICONS[i % ICONS.length];
        return (
          <div key={i} className="rounded-2xl bg-surface p-4 md:p-6">
            <Icon className="h-6 w-6 text-primary md:h-7 md:w-7" />
            <EditableText as="p" list="why" index={i} field="title" className="mt-3 block text-[15px] font-bold md:mt-5 md:text-lg" />
            <EditableText as="p" list="why" index={i} field="text" multiline className="mt-1.5 line-clamp-3 block text-[13px] leading-5 text-muted-foreground md:mt-2 md:line-clamp-none md:text-[15px] md:leading-7" />
          </div>
        );
      })}
    </div>
  );
}
