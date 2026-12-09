"use client";

import { useActionState } from "react";
import { addMemberAction, resetAccessAction, setRoleAction } from "@/app/admin/_actions/team";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ActionMessage, useAction } from "./ui";

const ROLE_OPTIONS = [
  ["admin", "مدير — كل شيء"],
  ["editor", "محرر — ينشر ويوافق ويعدّل المحتوى"],
  ["viewer", "مشاهد — يشاهد فقط"],
  ["disabled", "موقوف (لا يستطيع الدخول)"],
];

export function RoleSelect({ id, role, self }: { id: string; role: string; self: boolean }) {
  const a = useAction(setRoleAction);
  return (
    <div>
      <select defaultValue={role} disabled={a.pending} onChange={(e) => a.run(id, e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
        {ROLE_OPTIONS.map(([k, l]) => (
          <option key={k} value={k}>{l}{self && k === role ? " (أنت)" : ""}</option>
        ))}
      </select>
      <ActionMessage result={a.result} className="mt-1 text-[11px]" />
    </div>
  );
}

export function ResetAccess({ id }: { id: string }) {
  const a = useAction(resetAccessAction);
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" disabled={a.pending} onClick={() => confirm("إصدار كلمة مرور مؤقتة جديدة؟") && a.run(id, false)}>
          كلمة مرور جديدة
        </Button>
        <Button size="sm" variant="ghost" disabled={a.pending} onClick={() => confirm("إلغاء التحقق بخطوتين وإصدار كلمة مرور جديدة؟") && a.run(id, true)}>
          + إلغاء الرمز
        </Button>
      </div>
      {a.result && <p className={`select-all text-[11px] ${a.result.ok ? "text-success" : "text-destructive"}`}>{a.result.message}</p>}
    </div>
  );
}

export function AddMemberForm() {
  const [state, action, pending] = useActionState(addMemberAction, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input name="full_name" placeholder="الاسم" className="w-40" />
        <Input name="email" type="email" placeholder="email@example.com" dir="ltr" className="w-64" required />
        <Select name="role" defaultValue="editor" className="w-auto">
          <option value="editor">محرر</option>
          <option value="viewer">مشاهد</option>
          <option value="admin">مدير</option>
        </Select>
        <Button type="submit" disabled={pending}>إضافة للفريق</Button>
      </div>
      {state.message && <p className={`select-all text-sm ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</p>}
    </form>
  );
}
