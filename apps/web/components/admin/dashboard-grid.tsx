"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, LayoutGrid, RotateCcw, Save, X } from "lucide-react";
import { useState } from "react";
import { saveLayoutAction } from "@/app/admin/_actions/layout";
import { Button } from "@/components/ui/button";
import { DEFAULT_LAYOUT, SIZE_LABEL, SIZE_ORDER, WIDGETS, type LayoutItem, type WidgetId, type WidgetSize } from "@/lib/admin/dashboard-layout";
import { cn } from "@/lib/utils";
import { ActionMessage, useAction } from "./ui";

const SPAN: Record<WidgetSize, string> = { s: "xl:col-span-2", m: "xl:col-span-3", l: "xl:col-span-4", f: "xl:col-span-6" };

/**
 * بطاقات «نظرة عامة» قابلة للترتيب: سحب وإفلات (أو أسهم على الجوال)، تغيير العرض، إخفاء وإظهار.
 * البطاقات تُبنى في الخادم وتصل هنا جاهزة؛ هذا المكوّن يرتّبها فقط.
 */
export function DashboardGrid({ initial, widgets }: { initial: LayoutItem[]; widgets: Partial<Record<WidgetId, React.ReactNode>> }) {
  const [layout, setLayout] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [dragId, setDragId] = useState<WidgetId | null>(null);
  const [overId, setOverId] = useState<WidgetId | null>(null);
  const save = useAction(saveLayoutAction);
  const dirty = JSON.stringify(layout) !== JSON.stringify(initial);

  const update = (id: WidgetId, patch: Partial<LayoutItem>) => setLayout((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (id: WidgetId, to: number) =>
    setLayout((l) => {
      const from = l.findIndex((x) => x.id === id);
      if (from < 0 || to < 0 || to >= l.length || from === to) return l;
      const next = [...l];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
  // أقرب بطاقة ظاهرة قبل/بعد (الأسهم تتخطى المخفية)
  const step = (id: WidgetId, dir: -1 | 1) => {
    const shown = layout.filter((x) => !x.hidden && widgets[x.id] != null);
    const i = shown.findIndex((x) => x.id === id);
    const target = shown[i + dir];
    if (target) move(id, layout.findIndex((x) => x.id === target.id));
  };

  const visible = layout.filter((x) => !x.hidden && widgets[x.id] != null);
  const hidden = layout.filter((x) => x.hidden && widgets[x.id] != null);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {editing ? (
          <>
            <ActionMessage result={save.result} />
            <Button size="sm" variant="ghost" onClick={() => setLayout(DEFAULT_LAYOUT)} title="الترتيب الافتراضي">
              <RotateCcw className="h-4 w-4" /> افتراضي
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setLayout(initial); setEditing(false); }}>
              <X className="h-4 w-4" /> إلغاء
            </Button>
            <Button
              size="sm"
              disabled={save.pending || !dirty}
              onClick={async () => {
                const r = await save.run(JSON.stringify(layout) === JSON.stringify(DEFAULT_LAYOUT) ? null : layout);
                if (r?.ok) setEditing(false);
              }}
            >
              <Save className="h-4 w-4" /> {save.pending ? "جارٍ الحفظ..." : "حفظ الترتيب"}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <LayoutGrid className="h-4 w-4" /> تخصيص اللوحة
          </Button>
        )}
      </div>

      {editing && (
        <div className="mb-4 rounded-lg border border-dashed border-primary/50 bg-primary/5 p-3 text-xs text-muted-foreground">
          اسحب البطاقة من المقبض <GripVertical className="inline h-3.5 w-3.5" /> لتغيير مكانها (أو استعمل الأسهم على الجوال)، وغيّر عرضها أو أخفها. الترتيب خاص بك ولا يغيّر لوحة باقي الفريق.
          {hidden.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span>مخفية:</span>
              {hidden.map((x) => (
                <button key={x.id} type="button" onClick={() => update(x.id, { hidden: false })} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-foreground hover:bg-secondary">
                  <Eye className="h-3.5 w-3.5" /> {WIDGETS[x.id].label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-6">
        {visible.map((x, i) => (
          <div
            key={x.id}
            className={cn(
              "relative min-w-0",
              SPAN[x.size],
              editing && "rounded-lg ring-1 ring-border ring-offset-4 ring-offset-background",
              editing && overId === x.id && dragId !== x.id && "ring-2 ring-primary",
              dragId === x.id && "opacity-40",
            )}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOverId(x.id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId && dragId !== x.id) move(dragId, layout.findIndex((l) => l.id === x.id));
              setDragId(null);
              setOverId(null);
            }}
          >
            {editing && (
              <div
                className="mb-2 flex cursor-grab items-center gap-1 rounded-md bg-secondary px-2 py-1 text-xs active:cursor-grabbing"
                draggable
                onDragStart={(e) => {
                  setDragId(x.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", x.id);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <GripVertical className="h-4 w-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate font-medium">{WIDGETS[x.id].label}</span>
                <select
                  aria-label="عرض البطاقة"
                  className="h-7 rounded border border-input bg-background px-1 text-xs"
                  value={x.size}
                  onChange={(e) => update(x.id, { size: e.target.value as WidgetSize })}
                >
                  {SIZE_ORDER.map((s) => (
                    <option key={s} value={s}>{SIZE_LABEL[s]}</option>
                  ))}
                </select>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" disabled={i === 0} onClick={() => step(x.id, -1)} aria-label="قبل">
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" disabled={i === visible.length - 1} onClick={() => step(x.id, 1)} aria-label="بعد">
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => update(x.id, { hidden: true })} aria-label="إخفاء">
                  <EyeOff className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            <div className={cn(editing && "pointer-events-none select-none")}>{widgets[x.id]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
