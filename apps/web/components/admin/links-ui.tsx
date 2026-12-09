"use client";

import { Check, Copy, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { createLinkAction, deleteLinkAction, toggleLinkAction } from "@/app/admin/_actions/links";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ActionMessage, Switch, useAction } from "./ui";

export interface LinkRow {
  id: string;
  code: string;
  kind: "go" | "ref";
  target_url: string;
  label: string;
  channel: string;
  channelLabel: string;
  active: boolean;
  url: string;
  clicks: number;
  prev: number;
  mobilePct: number;
  leads: number | null;
  topCountries: string;
  spark: number[];
}

export function NewLinkForm({ channels }: { channels: Record<string, string> }) {
  const [state, action, pending] = useActionState(createLinkAction, { ok: false, message: "" });
  const [kind, setKind] = useState<"go" | "ref">("go");
  return (
    <form action={action} className="grid grid-cols-2 gap-3 md:grid-cols-6 md:items-end">
      <div>
        <Label>النوع</Label>
        <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as "go" | "ref")}>
          <option value="go">خارجي /go (رابط الوسيط)</option>
          <option value="ref">إحالة /r (لصفحة بالموقع)</option>
        </Select>
      </div>
      <div>
        <Label>الرمز</Label>
        <Input name="code" placeholder={kind === "go" ? "telegram-bio" : "ahmed"} required dir="ltr" pattern="[a-z0-9][a-z0-9\-]{1,39}" />
      </div>
      <div className="col-span-2">
        <Label>{kind === "go" ? "الوجهة (رابط التسجيل عند الوسيط)" : "الصفحة (اختياري)"}</Label>
        <Input name="target_url" placeholder={kind === "go" ? "https://broker.com/register?ib=..." : "/"} required={kind === "go"} dir="ltr" />
      </div>
      <div>
        <Label>القناة</Label>
        <Select name="channel" defaultValue="telegram">
          {Object.entries(channels).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
      </div>
      <div>
        <Label>وصف</Label>
        <Input name="label" placeholder="بايو القناة" />
      </div>
      <div className="col-span-2 flex items-center gap-3 md:col-span-6 md:justify-end">
        <ActionMessage result={state} />
        <Button type="submit" disabled={pending}>إنشاء رابط</Button>
      </div>
    </form>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      title="نسخ"
      onClick={() => navigator.clipboard.writeText(text).then(() => (setOk(true), setTimeout(() => setOk(false), 1500)))}
      className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      {ok ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

function Spark({ v }: { v: number[] }) {
  const max = Math.max(1, ...v);
  return (
    <div className="flex h-6 items-end gap-px" aria-hidden>
      {v.map((n, i) => (
        <span key={i} className="w-1 rounded-sm bg-primary/70" style={{ height: `${Math.max(2, (n / max) * 24)}px` }} />
      ))}
    </div>
  );
}

function Row({ r, canEdit }: { r: LinkRow; canEdit: boolean }) {
  const toggle = useAction(toggleLinkAction);
  const del = useAction(deleteLinkAction);
  const delta = r.prev ? Math.round(((r.clicks - r.prev) / r.prev) * 100) : null;
  return (
    <tr className={cn("border-t border-border/60 align-middle [&>td]:px-3 [&>td]:py-3", !r.active && "opacity-50")}>
      <td>
        <div className="flex items-center gap-1">
          <code dir="ltr" className="num text-[13px] font-semibold">{r.url.replace(/^https?:\/\//, "")}</code>
          <CopyBtn text={r.url} />
        </div>
        <p className="mt-0.5 max-w-[260px] truncate text-xs text-muted-foreground" dir="ltr" title={r.target_url}>→ {r.target_url}</p>
      </td>
      <td>
        <p className="text-sm">{r.label || "—"}</p>
        <p className="text-xs text-muted-foreground">{r.channelLabel} · {r.kind === "go" ? "خارجي" : "إحالة"}</p>
      </td>
      <td className="num text-end">
        <p className="text-[15px] font-bold">{r.clicks.toLocaleString("en")}</p>
        {delta !== null && <p className={cn("text-xs", delta >= 0 ? "text-success" : "text-destructive")}>{delta >= 0 ? "+" : ""}{delta}%</p>}
      </td>
      <td><Spark v={r.spark} /></td>
      <td className="num text-center text-sm">{r.leads ?? "—"}</td>
      <td className="num text-center text-sm">{r.mobilePct}%</td>
      <td className="text-xs text-muted-foreground" dir="ltr">{r.topCountries || "—"}</td>
      <td>
        {canEdit && (
          <div className="flex items-center justify-end gap-2">
            <Switch checked={r.active} onChange={(v) => toggle.run(r.id, v)} label="نشط" />
            <button
              type="button"
              onClick={() => confirm(`حذف ${r.code} ونقراته؟`) && del.run(r.id)}
              className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              title="حذف"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

export function LinksTable({ rows, canEdit }: { rows: LinkRow[]; canEdit: boolean }) {
  if (!rows.length) return <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">لا روابط بعد — أنشئ أول رابط لكل قناة تنشر فيها.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-secondary/50 text-xs text-muted-foreground">
          <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium">
            <th>الرابط</th>
            <th>الوصف / القناة</th>
            <th className="!text-end">النقرات (30 يوم)</th>
            <th>آخر 14 يوماً</th>
            <th className="!text-center">طلبات</th>
            <th className="!text-center">جوال</th>
            <th>الدول</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Row key={r.id} r={r} canEdit={canEdit} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
