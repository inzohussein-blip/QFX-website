"use client";

import { BellRing, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { createMemberAlertAction, deleteMemberAlertAction, saveMemberPushAction, syncWatchlistAction } from "@/app/(site)/account/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { SymbolLogo } from "@/components/market/symbol-logo";
import { marketHref } from "@/config/markets";
import { useWatchlist, writeWatchlist } from "@/lib/watchlist";

export interface MemberAlert {
  id: string;
  symbol: string;
  direction: "above" | "below";
  price: number;
  active: boolean;
  triggered_at: string | null;
}

/** قائمتي: دمج المحفوظ بالمتصفح مع المحفوظ بالحساب (مرة واحدة عند فتح الصفحة) */
export function MyWatchlist({ server, names }: { server: string[]; names: Record<string, string> }) {
  const { list, toggle } = useWatchlist((next) => void syncWatchlistAction(next));
  useEffect(() => {
    const local = JSON.parse(localStorage.getItem("qfx-watchlist") ?? "[]") as string[];
    const merged = [...new Set([...local, ...server])];
    if (merged.length !== local.length) writeWatchlist(merged);
    if (merged.length !== server.length) void syncWatchlistAction(merged);
    // مرة واحدة فقط
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!list.length) {
    return <p className="text-sm text-muted-foreground">لا رموز بعد — اضغط <Star className="inline h-3.5 w-3.5" /> «متابعة» في صفحة أي سوق.</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {list.map((s) => (
        <li key={s} className="flex items-center gap-3 py-2.5">
          <SymbolLogo symbol={s} size={28} />
          <Link href={marketHref(s)} className="min-w-0 flex-1">
            <span className="num font-bold">{s}</span>
            <span className="ms-2 text-sm text-muted-foreground">{names[s] ?? ""}</span>
          </Link>
          <button type="button" onClick={() => toggle(s)} className="rounded p-1.5 text-muted-foreground hover:text-destructive" aria-label={`إزالة ${s}`}>
            <Trash2 className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export function PushButton() {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const [state, setState] = useState<"unsupported" | "off" | "on" | "denied" | "busy">("off");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- دعم الإشعارات وإذنها من المتصفح فقط
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !key) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.getRegistration("/sw.js").then(async (reg) => setState((await reg?.pushManager.getSubscription()) ? "on" : "off"));
  }, [key]);
  if (state === "unsupported") return <p className="text-xs text-muted-foreground">الإشعارات غير متاحة في هذا المتصفح. على آيفون: أضف الموقع للشاشة الرئيسية أولاً.</p>;
  if (state === "on") return <p className="flex items-center gap-1.5 text-sm text-success"><BellRing className="h-4 w-4" /> الإشعارات مفعّلة على هذا الجهاز</p>;
  if (state === "denied") return <p className="text-xs text-muted-foreground">رفضت الإشعارات — فعّلها من إعدادات المتصفح.</p>;
  return (
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          try {
            if ((await Notification.requestPermission()) !== "granted") return setState("denied");
            const reg = await navigator.serviceWorker.register("/sw.js");
            await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key!) });
            const r = await saveMemberPushAction(sub.toJSON() as never, navigator.userAgent);
            setMsg(r.message);
            setState(r.ok ? "on" : "off");
          } catch {
            setMsg("تعذّر التفعيل");
            setState("off");
          }
        }}
      >
        <BellRing className="h-4 w-4" /> فعّل الإشعارات على هذا الجهاز
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  );
}

export function MemberAlerts({ alerts, markets }: { alerts: MemberAlert[]; markets: { symbol: string; name: string; price: number }[] }) {
  const [state, action, pending] = useActionState(createMemberAlertAction, { ok: false, message: "" });
  const [symbol, setSymbol] = useState(markets[0]?.symbol ?? "XAUUSD");
  const [, start] = useTransition();
  const cur = markets.find((m) => m.symbol === symbol);
  return (
    <div className="space-y-5">
      <PushButton />
      <form action={action} className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
        <div>
          <Label>الرمز</Label>
          <Select name="symbol" value={symbol} onChange={(e) => setSymbol(e.target.value)} dir="ltr">
            {markets.map((m) => <option key={m.symbol} value={m.symbol}>{m.symbol}</option>)}
          </Select>
        </div>
        <div>
          <Label>الشرط</Label>
          <Select name="direction" defaultValue="above">
            <option value="above">يصعد فوق</option>
            <option value="below">ينزل تحت</option>
          </Select>
        </div>
        <div>
          <Label>السعر</Label>
          <Input name="price" inputMode="decimal" dir="ltr" required placeholder={cur ? String(cur.price) : ""} />
        </div>
        <Button type="submit" disabled={pending}>إضافة تنبيه</Button>
        {state.message && <p className={`col-span-2 text-sm sm:col-span-4 ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</p>}
      </form>
      {alerts.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {alerts.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="num font-bold">{a.symbol}</span>
              <span className="text-muted-foreground">{a.direction === "above" ? "فوق" : "تحت"}</span>
              <span className="num">{Number(a.price)}</span>
              <span className={`ms-auto text-xs ${a.active ? "text-primary" : "text-muted-foreground"}`}>{a.active ? "يراقب" : "تحقق ✅"}</span>
              <button type="button" onClick={() => start(() => deleteMemberAlertAction(a.id))} className="rounded p-1.5 text-muted-foreground hover:text-destructive" aria-label="حذف">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">يُفحص السعر كل بضع دقائق أثناء فتح السوق. حتى 10 تنبيهات نشطة.</p>
    </div>
  );
}
