"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mfaVerify, type LoginState } from "../login/actions";

export function MfaChallenge({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(mfaVerify, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required dir="ltr" className="text-center text-2xl tracking-[0.5em]" autoFocus />
      {state.message && <p className="text-sm text-destructive">{state.message}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "جارٍ التحقق..." : "تحقق"}
      </Button>
    </form>
  );
}
