"use client";

import { useMemo, useState } from "react";
import { Input, Label, Select } from "@/components/ui/input";
import { marginUsd, pipValueUsd, positionSize, profitLoss, specOf } from "@/lib/calc";
import { cn } from "@/lib/utils";

export interface CalcMarket {
  symbol: string;
  name: string;
  price: number;
  digits: number;
}

const TABS = [
  ["size", "حجم الصفقة"],
  ["pip", "قيمة النقطة"],
  ["margin", "الهامش"],
  ["pl", "الربح والخسارة"],
] as const;
type Tab = (typeof TABS)[number][0];

const usd = (n: number) => (Number.isFinite(n) ? `$${n.toLocaleString("en", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` : "—");
const num = (v: string) => Number(v.replace(",", "."));

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Result({ items }: { items: [string, string, boolean?][] }) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl bg-secondary p-5 sm:grid-cols-3" aria-live="polite">
      {items.map(([k, v, big]) => (
        <div key={k}>
          <p className="text-[13px] text-muted-foreground">{k}</p>
          <p className={cn("num mt-1 font-bold", big ? "text-[28px] text-primary" : "text-xl")}>{v}</p>
        </div>
      ))}
    </div>
  );
}

export function Calculators({ markets, initial = "size" }: { markets: CalcMarket[]; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  const [symbol, setSymbol] = useState(markets[0]?.symbol ?? "XAUUSD");
  const m = markets.find((x) => x.symbol === symbol) ?? markets[0];
  const [price, setPrice] = useState(String(m?.price ?? ""));
  const [balance, setBalance] = useState("1000");
  const [risk, setRisk] = useState("1");
  const [stop, setStop] = useState("30");
  const [lots, setLots] = useState("0.10");
  const [lev, setLev] = useState("100");
  const [dir, setDir] = useState<"buy" | "sell">("buy");
  const [entry, setEntry] = useState(String(m?.price ?? ""));
  const [exit, setExit] = useState("");

  const pickSymbol = (s: string) => {
    setSymbol(s);
    const x = markets.find((y) => y.symbol === s);
    if (x) {
      setPrice(String(x.price));
      setEntry(String(x.price));
      setExit("");
    }
  };

  const sp = specOf(symbol);
  const p = num(price) || m?.price || 0;
  const out = useMemo(() => {
    if (tab === "size") {
      const r = positionSize(symbol, num(balance), num(risk), num(stop), p);
      return [["حجم الصفقة", `${r.lots.toFixed(2)} لوت`, true], ["المبلغ المعرّض للخطر", usd(r.riskUsd)], ["قيمة النقطة للوت", usd(r.perLot)]] as [string, string, boolean?][];
    }
    if (tab === "pip") {
      const v = pipValueUsd(symbol, num(lots), p);
      return [["قيمة النقطة", usd(v), true], ["لكل 10 نقاط", usd(v * 10)], ["حجم النقطة", String(sp.pip)]] as [string, string, boolean?][];
    }
    if (tab === "margin") {
      const v = marginUsd(symbol, num(lots), p, num(lev));
      return [["الهامش المطلوب", usd(v), true], ["القيمة الاسمية", usd(v * num(lev))], ["حجم العقد", `${(sp.contract * num(lots)).toLocaleString("en")} ${sp.unit}`]] as [string, string, boolean?][];
    }
    const r = profitLoss(symbol, dir, num(lots), num(entry), num(exit) || num(entry));
    return [["الربح/الخسارة", `${r.usd >= 0 ? "+" : ""}${usd(r.usd)}`, true], ["النقاط", `${r.pips >= 0 ? "+" : ""}${r.pips.toFixed(1)}`], ["قيمة النقطة", usd(pipValueUsd(symbol, num(lots), num(exit) || p))]] as [string, string, boolean?][];
  }, [tab, symbol, balance, risk, stop, p, lots, lev, dir, entry, exit, sp]);

  return (
    <div className="rounded-2xl border border-border p-4 md:p-6">
      <div role="tablist" className="scrollbar-none -mx-1 mb-5 flex gap-1 overflow-x-auto px-1">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("h-10 shrink-0 rounded-pill px-4 text-sm font-semibold transition-colors", tab === k ? "bg-foreground text-background" : "bg-secondary hover:bg-secondary/70")}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="الرمز">
          <Select value={symbol} onChange={(e) => pickSymbol(e.target.value)} dir="ltr">
            {markets.map((x) => (
              <option key={x.symbol} value={x.symbol}>{x.symbol} — {x.name}</option>
            ))}
          </Select>
        </Field>
        {tab !== "pl" && (
          <Field label="السعر الحالي" hint="يُملأ تلقائياً (قد يتأخر قليلاً)">
            <Input inputMode="decimal" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        )}
        {tab === "size" && (
          <>
            <Field label="رصيد الحساب ($)">
              <Input inputMode="decimal" dir="ltr" value={balance} onChange={(e) => setBalance(e.target.value)} />
            </Field>
            <Field label="نسبة المخاطرة (%)" hint="المحترفون: 0.5–2% للصفقة">
              <Input inputMode="decimal" dir="ltr" value={risk} onChange={(e) => setRisk(e.target.value)} />
            </Field>
            <Field label="وقف الخسارة (نقاط)">
              <Input inputMode="decimal" dir="ltr" value={stop} onChange={(e) => setStop(e.target.value)} />
            </Field>
          </>
        )}
        {tab !== "size" && (
          <Field label="حجم الصفقة (لوت)">
            <Input inputMode="decimal" dir="ltr" value={lots} onChange={(e) => setLots(e.target.value)} />
          </Field>
        )}
        {tab === "margin" && (
          <Field label="الرافعة المالية (1:x)">
            <Select value={lev} onChange={(e) => setLev(e.target.value)} dir="ltr">
              {[10, 20, 30, 50, 100, 200, 400, 500, 1000].map((v) => (
                <option key={v} value={v}>1:{v}</option>
              ))}
            </Select>
          </Field>
        )}
        {tab === "pl" && (
          <>
            <Field label="الاتجاه">
              <Select value={dir} onChange={(e) => setDir(e.target.value as "buy" | "sell")}>
                <option value="buy">شراء</option>
                <option value="sell">بيع</option>
              </Select>
            </Field>
            <Field label="سعر الدخول">
              <Input inputMode="decimal" dir="ltr" value={entry} onChange={(e) => setEntry(e.target.value)} />
            </Field>
            <Field label="سعر الخروج">
              <Input inputMode="decimal" dir="ltr" value={exit} placeholder={entry} onChange={(e) => setExit(e.target.value)} />
            </Field>
          </>
        )}
      </div>
      <div className="mt-5">
        <Result items={out} />
      </div>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">
        المواصفات القياسية: العملات 100,000 وحدة للوت، الذهب 100 أونصة (النقطة = 0.1)، الفضة 5,000 أونصة، النفط 1,000 برميل. مواصفات وسيطك قد تختلف — راجعها قبل التداول. الحساب في متصفحك ولا يُرسل أي شيء.
      </p>
    </div>
  );
}
