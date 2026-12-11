"use client";

import {
  SCENARIO_ACTIONS, SCENARIO_FIELDS, SCENARIO_OPS, SCENARIO_TRIGGERS,
  type ActionType, type Scenario, type ScenarioAction, type ScenarioCondition, type ScenarioLogEntry, type ScenarioTrigger,
} from "@qfx/shared";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X, Zap } from "lucide-react";
import { useState } from "react";
import { deleteScenarioAction, moveScenarioAction, saveScenarioAction, toggleScenarioAction } from "@/app/admin/_actions/scenarios";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Field, inputCls } from "./settings/common";
import { ActionMessage, Switch, useAction } from "./ui";

interface Dest {
  id: string;
  label: string;
}

const EMPTY: Scenario = { id: "", name: "", enabled: true, trigger: "news", match: "all", conditions: [], actions: [{ type: "notify", text: "" }] };

/** أمثلة جاهزة تُفتح في المحرر */
const EXAMPLES: { title: string; make: (dests: Dest[]) => Scenario }[] = [
  {
    title: "🥇 خبر قوي عن الذهب ← تنبيه لي",
    make: () => ({ ...EMPTY, name: "أخبار الذهب القوية", conditions: [{ field: "category", op: "has", value: "gold" }, { field: "score", op: "gte", value: 75 }], actions: [{ type: "notify", text: "خبر مهم عن الذهب" }] }),
  },
  {
    title: "🇺🇸 خبر أمريكي قوي بالمفكرة ← قناة إضافية",
    make: (d) => ({ ...EMPTY, name: "أخبار الدولار القوية", trigger: "event", conditions: [{ field: "currency", op: "eq", value: "USD" }, { field: "impact", op: "eq", value: "high" }], actions: [{ type: "post", targets: d.slice(0, 1).map((x) => x.id), prefix: "🚨 انتباه: خبر قوي على الدولار" }] }),
  },
  {
    title: "📊 كل تنبيه TradingView ← موافقتي أولاً",
    make: () => ({ ...EMPTY, name: "مراجعة تنبيهات TradingView", trigger: "tradingview", actions: [{ type: "approval" }] }),
  },
  {
    title: "🔗 كل توصية جديدة ← n8n / Make",
    make: () => ({ ...EMPTY, name: "إرسال التوصيات لـ n8n", trigger: "signal", actions: [{ type: "webhook", url: "https://" }] }),
  },
];

const fmtAgo = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "الآن" : m < 60 ? `قبل ${m} د` : m < 1440 ? `قبل ${Math.round(m / 60)} س` : `قبل ${Math.round(m / 1440)} يوم`;
};

function summary(sc: Scenario, dests: Dest[]) {
  const cond = sc.conditions.map((c) => {
    const f = SCENARIO_FIELDS[c.field];
    const v = f.options?.[String(c.value)] ?? c.value;
    return `${f.label} ${SCENARIO_OPS[f.type][c.op]?.replace(/^[^ ]+ /, "")} «${v}»`;
  });
  const acts = sc.actions.map((a) =>
    a.type === "post" ? `${SCENARIO_ACTIONS.post.label}: ${(a.targets ?? []).map((t) => dests.find((d) => d.id === t)?.label ?? t).join("، ")}` : SCENARIO_ACTIONS[a.type].label,
  );
  return { cond: cond.length ? cond.join(sc.match === "all" ? " و " : " أو ") : "كل حدث", acts };
}

export function ScenariosEditor({ initial, dests, log, canEdit }: { initial: Scenario[]; dests: Dest[]; log: ScenarioLogEntry[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<Scenario | null>(null);
  const toggle = useAction(toggleScenarioAction);
  const del = useAction(deleteScenarioAction);
  const move = useAction(moveScenarioAction);
  const runs = (id: string) => log.filter((l) => l.id === id);

  return (
    <div className="space-y-6">
      {editing ? (
        <ScenarioForm key={editing.id || "new"} initial={editing} dests={dests} onClose={() => setEditing(null)} />
      ) : (
        canEdit && (
          <div className="rounded-lg border border-dashed border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setEditing({ ...EMPTY })}>
                <Plus className="h-4 w-4" /> سيناريو جديد
              </Button>
              <span className="text-xs text-muted-foreground">أو ابدأ من مثال:</span>
              {EXAMPLES.map((ex) => (
                <button key={ex.title} onClick={() => setEditing(ex.make(dests))} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-accent">
                  {ex.title}
                </button>
              ))}
            </div>
          </div>
        )
      )}

      <div className="space-y-3">
        {initial.map((sc, i) => {
          const s = summary(sc, dests);
          const r = runs(sc.id);
          const last = r[0];
          return (
            <div key={sc.id} className={cn("rounded-lg border border-border bg-card p-4", !sc.enabled && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Zap className="h-4 w-4 text-gold" />
                    <p className="font-semibold">{sc.name}</p>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{SCENARIO_TRIGGERS[sc.trigger].label}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">إذا:</span> {s.cond}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">نفّذ:</span> {s.acts.join(" • ")}
                  </p>
                  <p className="num mt-1.5 text-[11px] text-muted-foreground">
                    {r.length ? `اشتغل ${r.length} مرة مؤخراً • آخرها ${fmtAgo(last.at)}${last.error ? " • ⚠️ آخر تشغيل فيه خطأ" : ""}` : "لم يشتغل بعد"}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <Switch checked={sc.enabled} onChange={(v) => toggle.run(sc.id, v)} disabled={toggle.pending} />
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="لأعلى" disabled={i === 0 || move.pending} onClick={() => move.run(sc.id, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="لأسفل" disabled={i === initial.length - 1 || move.pending} onClick={() => move.run(sc.id, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="تعديل" onClick={() => setEditing(sc)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0"
                      aria-label="حذف"
                      disabled={del.pending}
                      onClick={() => confirm(`حذف «${sc.name}»؟`) && del.run(sc.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!initial.length && !editing && (
          <p className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">لا توجد سيناريوهات بعد. ابدأ بمثال من الأعلى.</p>
        )}
        <ActionMessage result={toggle.result ?? del.result} />
      </div>

      <div>
        <h2 className="mb-2 text-base font-bold">آخر التشغيلات</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
                <th>متى</th><th>السيناريو</th><th>الحدث</th><th>ما نُفّذ</th>
              </tr>
            </thead>
            <tbody>
              {log.slice(0, 40).map((l, i) => (
                <tr key={i} className="border-t border-border/60 align-top [&>td]:px-3 [&>td]:py-2">
                  <td className="num whitespace-nowrap text-xs text-muted-foreground">{fmtAgo(l.at)}</td>
                  <td className="font-medium">{l.name}</td>
                  <td className="max-w-xs truncate text-xs" title={l.title}>{l.title}</td>
                  <td className="text-xs">
                    {l.actions.map((a) => SCENARIO_ACTIONS[a].label).join(" • ") || "—"}
                    {l.error && <span className="mt-0.5 block text-destructive">{l.error}</span>}
                  </td>
                </tr>
              ))}
              {!log.length && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-muted-foreground">لا تشغيلات بعد</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ScenarioForm({ initial, dests, onClose }: { initial: Scenario; dests: Dest[]; onClose: () => void }) {
  const [sc, setSc] = useState<Scenario>(initial);
  const save = useAction(saveScenarioAction);
  const def = SCENARIO_TRIGGERS[sc.trigger];

  const setTrigger = (trigger: ScenarioTrigger) => {
    const d = SCENARIO_TRIGGERS[trigger];
    setSc({
      ...sc,
      trigger,
      conditions: sc.conditions.filter((c) => d.fields.includes(c.field)),
      actions: sc.actions.filter((a) => d.actions.includes(a.type)).length ? sc.actions.filter((a) => d.actions.includes(a.type)) : [{ type: d.actions.includes("notify") ? "notify" : d.actions[0] }],
    });
  };
  const setCond = (i: number, patch: Partial<ScenarioCondition>) => setSc({ ...sc, conditions: sc.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const newCond = (field: string): ScenarioCondition => {
    const f = SCENARIO_FIELDS[field];
    return { field, op: Object.keys(SCENARIO_OPS[f.type])[0], value: f.options ? Object.keys(f.options)[0] : f.type === "number" ? 70 : "" };
  };
  const setAct = (i: number, patch: Partial<ScenarioAction>) => setSc({ ...sc, actions: sc.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) });

  return (
    <div className="rounded-lg border-2 border-primary/40 bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold">{initial.id ? "تعديل سيناريو" : "سيناريو جديد"}</h2>
        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={onClose} aria-label="إغلاق">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="الاسم">
          <input className={inputCls} value={sc.name} maxLength={60} onChange={(e) => setSc({ ...sc, name: e.target.value })} placeholder="مثلاً: أخبار الذهب القوية" />
        </Field>
        <Field label="عندما يصل">
          <select className={inputCls} value={sc.trigger} onChange={(e) => setTrigger(e.target.value as ScenarioTrigger)}>
            {Object.entries(SCENARIO_TRIGGERS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </Field>
      </div>

      {/* الشروط */}
      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">إذا تحقق</p>
          <select className={cn(inputCls, "h-8 w-auto")} value={sc.match} onChange={(e) => setSc({ ...sc, match: e.target.value as "all" | "any" })}>
            <option value="all">كل الشروط</option>
            <option value="any">أي شرط</option>
          </select>
          <span className="text-xs text-muted-foreground">(بدون شروط = كل حدث)</span>
        </div>
        <div className="space-y-2">
          {sc.conditions.map((c, i) => {
            const f = SCENARIO_FIELDS[c.field];
            return (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                <select className={inputCls} value={c.field} onChange={(e) => setCond(i, newCond(e.target.value))}>
                  {def.fields.map((k) => (
                    <option key={k} value={k}>{SCENARIO_FIELDS[k].label}</option>
                  ))}
                </select>
                <select className={inputCls} value={c.op} onChange={(e) => setCond(i, { op: e.target.value })}>
                  {Object.entries(SCENARIO_OPS[f.type]).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                {f.options ? (
                  <select className={inputCls} value={String(c.value)} onChange={(e) => setCond(i, { value: e.target.value })}>
                    {Object.entries(f.options).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={inputCls}
                    type={f.type === "number" ? "number" : "text"}
                    value={c.value}
                    dir={f.type === "number" || c.field === "currency" || c.field === "symbol" ? "ltr" : "auto"}
                    onChange={(e) => setCond(i, { value: f.type === "number" ? Number(e.target.value) : e.target.value })}
                  />
                )}
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="حذف الشرط" onClick={() => setSc({ ...sc, conditions: sc.conditions.filter((_, j) => j !== i) })}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
          {sc.conditions.length < 10 && (
            <Button size="sm" variant="outline" onClick={() => setSc({ ...sc, conditions: [...sc.conditions, newCond(def.fields[0])] })}>
              <Plus className="h-4 w-4" /> شرط
            </Button>
          )}
        </div>
      </div>

      {/* الأفعال */}
      <div className="mt-5">
        <p className="mb-2 text-sm font-semibold">نفّذ</p>
        <div className="space-y-3">
          {sc.actions.map((a, i) => (
            <div key={i} className="rounded-md border border-border p-3">
              <div className="flex items-center gap-2">
                <select className={inputCls} value={a.type} onChange={(e) => setAct(i, { type: e.target.value as ActionType })}>
                  {def.actions.map((k) => (
                    <option key={k} value={k}>{SCENARIO_ACTIONS[k].label}</option>
                  ))}
                </select>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="حذف الفعل" disabled={sc.actions.length === 1} onClick={() => setSc({ ...sc, actions: sc.actions.filter((_, j) => j !== i) })}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">{SCENARIO_ACTIONS[a.type].help}</p>
              {a.type === "post" && (
                <div className="mt-2 space-y-2">
                  {dests.length ? (
                    <div className="flex flex-wrap gap-2">
                      {dests.map((d) => {
                        const on = (a.targets ?? []).includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setAct(i, { targets: on ? (a.targets ?? []).filter((t) => t !== d.id) : [...(a.targets ?? []), d.id] })}
                            className={cn("rounded-full border px-3 py-1 text-xs", on ? "border-primary bg-primary/10 text-primary" : "border-border")}
                          >
                            {on ? "✓ " : ""}{d.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-destructive">أضف قنوات النشر أولاً من الإعدادات.</p>
                  )}
                  <input className={inputCls} value={a.prefix ?? ""} maxLength={300} placeholder="سطر قبل المنشور (اختياري)" onChange={(e) => setAct(i, { prefix: e.target.value })} />
                </div>
              )}
              {a.type === "notify" && (
                <input className={cn(inputCls, "mt-2")} value={a.text ?? ""} maxLength={200} placeholder="نص التنبيه (اختياري، يُضاف عنوان الحدث تلقائياً)" onChange={(e) => setAct(i, { text: e.target.value })} />
              )}
              {a.type === "webhook" && (
                <input className={cn(inputCls, "mt-2")} dir="ltr" value={a.url ?? ""} placeholder="https://..." onChange={(e) => setAct(i, { url: e.target.value })} />
              )}
            </div>
          ))}
          {sc.actions.length < 6 && (
            <Button size="sm" variant="outline" onClick={() => setSc({ ...sc, actions: [...sc.actions, { type: def.actions.includes("notify") ? "notify" : def.actions[0] }] })}>
              <Plus className="h-4 w-4" /> فعل
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button
          size="sm"
          disabled={save.pending}
          onClick={async () => {
            const r = await save.run(sc);
            if (r?.ok) onClose();
          }}
        >
          {save.pending ? "جارٍ الحفظ..." : "حفظ السيناريو"}
        </Button>
        <Button size="sm" variant="outline" onClick={onClose}>إلغاء</Button>
        <ActionMessage result={save.result} />
      </div>
    </div>
  );
}
