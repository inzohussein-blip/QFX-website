"use client";

import { useState } from "react";
import { loginLinkAction, revokeDevicesAction, setPlanAction, updateLeadAction } from "@/app/admin/_actions/crm";
import { cn } from "@/lib/utils";
import { useAction } from "./ui";

export const LEAD_STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "جديد", tone: "bg-primary/15 text-primary" },
  contacted: { label: "تم التواصل", tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  registered: { label: "سجّل حساباً", tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  verified: { label: "مرتبط بالوكالة", tone: "bg-gold/15 text-gold" },
  funded: { label: "أودع ✅", tone: "bg-success/15 text-success" },
  rejected: { label: "مرفوض", tone: "bg-muted text-muted-foreground" },
};

export interface LeadRow {
  id: string;
  public_id: string;
  plan: "free" | "paid";
  paid_until: string | null;
  paidLabel: string | null;
  devices: number;
  full_name: string;
  email: string | null;
  phone: string | null;
  telegram_username: string | null;
  broker_account_id: string | null;
  status: string;
  referral_source: string | null;
  notes: string | null;
  createdLabel: string;
}

function PlanCell({ l, canEdit }: { l: LeadRow; canEdit: boolean }) {
  const a = useAction(setPlanAction);
  const active = l.plan === "paid" && (!l.paid_until || new Date(l.paid_until).getTime() > Date.now());
  const soon = active && !!l.paid_until && new Date(l.paid_until).getTime() - Date.now() < 7 * 86400_000;
  const verb = active ? "تمديد" : "تفعيل";
  return (
    <div className="space-y-1">
      <select
        value=""
        disabled={!canEdit || a.pending}
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return;
          if (v === "free") a.run(l.id, "free", 0);
          else a.run(l.id, "paid", Number(v));
        }}
        className={cn("h-8 rounded-md border-0 px-2 text-xs font-semibold", soon ? "bg-destructive/15 text-destructive" : active ? "bg-gold/15 text-gold" : "bg-muted text-muted-foreground")}
      >
        <option value="">{active ? `${soon ? "⏳" : "⭐"} مميز${l.paidLabel ? ` حتى ${l.paidLabel}` : ""}` : "مجاني"}</option>
        <option value="1">{verb} شهر</option>
        <option value="3">{verb} 3 أشهر</option>
        <option value="6">{verb} 6 أشهر</option>
        <option value="12">{verb} سنة</option>
        <option value="0">مميز بلا انتهاء</option>
        <option value="free">إرجاع للمجاني</option>
      </select>
      {a.result && <p className={cn("text-[11px]", a.result.ok ? "text-success" : "text-destructive")}>{a.result.message}</p>}
    </div>
  );
}

function AccessCell({ l, canEdit }: { l: LeadRow; canEdit: boolean }) {
  const link = useAction(loginLinkAction);
  const revoke = useAction(revokeDevicesAction);
  if (!canEdit) return <span className="num text-xs text-muted-foreground">{l.devices} جهاز</span>;
  return (
    <div className="space-y-1 text-xs">
      <div className="flex items-center gap-2">
        <span className="num text-muted-foreground">{l.devices} جهاز</span>
        <button className="text-primary hover:underline" disabled={link.pending} onClick={() => link.run(l.id)}>رابط دخول</button>
        {l.devices > 0 && (
          <button className="text-muted-foreground hover:text-destructive" disabled={revoke.pending} onClick={() => confirm("فصل كل أجهزة العميل؟") && revoke.run(l.id)}>
            فصل
          </button>
        )}
      </div>
      {link.result && (
        <p className={cn("max-w-56 break-all text-[11px]", link.result.ok ? "select-all text-foreground" : "text-destructive")} dir="ltr">
          {link.result.message}
        </p>
      )}
      {revoke.result && <p className="text-[11px] text-success">{revoke.result.message}</p>}
    </div>
  );
}

function Row({ l, canEdit }: { l: LeadRow; canEdit: boolean }) {
  const save = useAction(updateLeadAction);
  const [status, setStatus] = useState(l.status);
  const [notes, setNotes] = useState(l.notes ?? "");
  return (
    <tr className="border-t border-border/60 align-top [&>td]:px-3 [&>td]:py-2.5">
      <td className="num text-xs text-muted-foreground">{l.createdLabel}</td>
      <td>
        <p className="font-semibold">{l.full_name}</p>
        <p className="num text-xs text-primary" dir="ltr">{l.public_id}</p>
      </td>
      <td className="num text-xs leading-6">
        {l.telegram_username && (
          <a href={`https://t.me/${l.telegram_username}`} target="_blank" rel="noopener" className="block text-primary hover:underline">@{l.telegram_username}</a>
        )}
        {l.phone && <a href={`https://wa.me/${l.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener" className="block hover:underline">{l.phone}</a>}
        {l.email && <a href={`mailto:${l.email}`} className="block hover:underline">{l.email}</a>}
      </td>
      <td>
        <PlanCell l={l} canEdit={canEdit} />
      </td>
      <td className="num">{l.broker_account_id ?? "—"}</td>
      <td className="num text-xs">{l.referral_source ?? "—"}</td>
      <td>
        <select
          value={status}
          disabled={!canEdit || save.pending}
          onChange={(e) => {
            setStatus(e.target.value);
            save.run(l.id, { status: e.target.value });
          }}
          className={cn("h-8 rounded-md border-0 px-2 text-xs font-semibold", LEAD_STATUS[status]?.tone)}
        >
          {Object.entries(LEAD_STATUS).map(([k, v]) => (
            <option key={k} value={k} className="bg-card text-foreground">{v.label}</option>
          ))}
        </select>
      </td>
      <td>
        <input
          value={notes}
          disabled={!canEdit}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (l.notes ?? "") && save.run(l.id, { notes })}
          placeholder="ملاحظة..."
          className="h-8 w-44 rounded-md border border-input bg-background px-2 text-xs"
        />
        {save.result && !save.result.ok && <p className="mt-1 text-[11px] text-destructive">{save.result.message}</p>}
      </td>
      <td>
        <AccessCell l={l} canEdit={canEdit} />
      </td>
    </tr>
  );
}

export function LeadsTable({ leads, canEdit }: { leads: LeadRow[]; canEdit: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1200px] text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
            <th>التاريخ</th><th>العميل</th><th>التواصل</th><th>الخطة</th><th>رقم حساب التداول</th><th>المصدر</th><th>الحالة</th><th>ملاحظات</th><th>الأجهزة</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => (
            <Row key={l.id} l={l} canEdit={canEdit} />
          ))}
          {!leads.length && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">لا عملاء</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
