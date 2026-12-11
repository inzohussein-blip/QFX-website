"use client";

import { History, RotateCcw, Save, Trash2, Wand2 } from "lucide-react";
import { useState } from "react";
import { applyBuiltinPresetAction, applySavedPresetAction, deletePresetAction, restoreHistoryAction, savePresetAction } from "@/app/admin/_actions/presets";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/admin/format";
import { BUILTIN_PRESETS, SECTION_LABEL, type HistoryEntry, type SavedPreset } from "@/lib/admin/settings-presets";
import { Section, useAction } from "../ui";
import { inputCls } from "./common";

export function PresetsSection({ saved, history, timezone, canEdit }: { saved: SavedPreset[]; history: HistoryEntry[]; timezone: string; canEdit: boolean }) {
  const builtin = useAction(applyBuiltinPresetAction);
  const apply = useAction(applySavedPresetAction);
  const save = useAction(savePresetAction);
  const del = useAction(deletePresetAction);
  const restore = useAction(restoreHistoryAction);
  const [name, setName] = useState("");
  const [showAll, setShowAll] = useState(false);
  const busy = builtin.pending || apply.pending || save.pending || del.pending || restore.pending;
  const sure = (text: string) => window.confirm(text);

  return (
    <Section id="presets" title="🧩 قوالب جاهزة وسجل التغييرات" description="طبّق مجموعة إعدادات بضغطة، احفظ إعداداتك الحالية كقالب، وارجع لأي قيمة سابقة من السجل.">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Wand2 className="h-4 w-4 text-primary" /> قوالب جاهزة
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {BUILTIN_PRESETS.map((p) => (
          <div key={p.id} className="flex flex-col rounded-xl border border-border p-3">
            <p className="font-semibold">{p.name}</p>
            <p className="mt-1 flex-1 text-xs leading-5 text-muted-foreground">{p.desc}</p>
            {canEdit && (
              <Button size="sm" variant="outline" className="mt-3 self-start" disabled={busy} onClick={() => sure(`تطبيق «${p.name}»؟ يمكنك التراجع من السجل.`) && builtin.run(p.id)}>
                تطبيق
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-border p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Save className="h-4 w-4 text-primary" /> قوالبك المحفوظة
        </p>
        {canEdit && (
          <div className="mb-3 flex flex-wrap gap-2">
            <input className={`${inputCls} max-w-xs`} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="اسم القالب (مثلاً: رمضان)" />
            <Button
              size="sm"
              className="h-10"
              disabled={busy || !name.trim()}
              onClick={async () => {
                const r = await save.run(name);
                if (r.ok) setName("");
              }}
            >
              احفظ الإعدادات الحالية كقالب
            </Button>
          </div>
        )}
        <p className="mb-2 text-[11px] text-muted-foreground">القالب يحفظ كل الإعدادات ما عدا قنوات النشر.</p>
        <ul className="divide-y divide-border/60">
          {saved.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="font-semibold">{p.name}</span>
              <span className="num text-xs text-muted-foreground">
                {fmtDateTime(p.at, timezone)} · {p.by}
              </span>
              {canEdit && (
                <span className="ms-auto flex gap-1">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => sure(`إرجاع كل الإعدادات لقالب «${p.name}»؟`) && apply.run(p.id)}>
                    تطبيق
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" aria-label="حذف" disabled={busy} onClick={() => sure(`حذف القالب «${p.name}»؟`) && del.run(p.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </span>
              )}
            </li>
          ))}
          {!saved.length && <li className="py-3 text-center text-sm text-muted-foreground">لا قوالب محفوظة بعد</li>}
        </ul>
      </div>

      <div className="mt-6">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4 text-primary" /> سجل التغييرات
        </p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-xs text-muted-foreground">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
                <th>متى</th>
                <th>القسم</th>
                <th>من</th>
                <th>ملاحظة</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(showAll ? history : history.slice(0, 10)).map((h) => (
                <tr key={h.id} className="border-t border-border/60 [&>td]:px-3 [&>td]:py-2">
                  <td className="num whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(h.at, timezone)}</td>
                  <td>{SECTION_LABEL[h.key] ?? h.key}</td>
                  <td className="text-muted-foreground">{h.by}</td>
                  <td className="text-xs text-muted-foreground">{h.note ?? "تعديل يدوي"}</td>
                  <td className="text-end">
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => sure(`إرجاع «${SECTION_LABEL[h.key] ?? h.key}» لما كان عليه قبل هذا التغيير؟`) && restore.run(h.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> استرجاع ما قبله
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {!history.length && (
                <tr>
                  <td colSpan={5} className="px-3 py-5 text-center text-muted-foreground">
                    لا تغييرات مسجلة بعد — كل حفظ من الآن يُسجّل هنا
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {history.length > 10 && (
          <button type="button" className="mt-2 text-xs text-primary hover:underline" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "عرض أقل" : `عرض الكل (${history.length})`}
          </button>
        )}
      </div>
    </Section>
  );
}
