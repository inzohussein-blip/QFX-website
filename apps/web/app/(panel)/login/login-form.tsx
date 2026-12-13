"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { staffLogin, type LoginState } from "./actions";

export function LoginForm({ next = "/admin" }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(staffLogin, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <Label htmlFor="email">البريد الإلكتروني</Label>
        <Input id="email" name="email" type="email" required dir="ltr" autoComplete="username" defaultValue={state.email} key={state.email} />
      </div>
      <div>
        <Label htmlFor="password">كلمة المرور</Label>
        <Input id="password" name="password" type="password" required dir="ltr" autoComplete="current-password" />
      </div>
      {state.message && <p className="text-sm text-destructive">{state.message}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارٍ الدخول..." : "دخول"}
      </Button>
    </form>
  );
}
