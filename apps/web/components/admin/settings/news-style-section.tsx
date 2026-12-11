"use client";

import { EMOJI_THEMES, formatNews, newsImpact, NEWS_STYLES, PAIRS, SAMPLE_NEWS, type BotSettings, type EmojiTheme, type NewsStyle } from "@qfx/shared";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { TelegramPreview } from "../telegram-preview";
import { Section, Switch } from "../ui";
import { Field, inputCls, useSection } from "./common";

const MAX_PAIRS = 12;

export function NewsStyleSection({ initial, news, canEdit }: { initial: BotSettings["news_style"]; news: BotSettings["news"]; canEdit: boolean }) {
  const { value: v, setValue: set, bar } = useSection("news_style", initial);
  const [breaking, setBreaking] = useState(false);
  const [probe, setProbe] = useState("");
  const togglePair = (p: string) =>
    set({ ...v, pairs: v.pairs.includes(p) ? v.pairs.filter((x) => x !== p) : v.pairs.length < MAX_PAIRS ? [...v.pairs, p] : v.pairs, pairs_only: v.pairs_only && (v.pairs.length > 1 || !v.pairs.includes(p)) });
  const sample = formatNews({ ...SAMPLE_NEWS, breaking, score: breaking ? 92 : SAMPLE_NEWS.score }, v, { showTags: news.show_tags, showSource: news.show_source });
  const probeImpact = probe.trim() ? newsImpact(probe, v.pairs.length ? v.pairs : Object.keys(PAIRS)) : [];

  return (
    <Section id="news_style" title="🎨 شكل الخبر وهوية القناة" description="كيف يظهر الخبر في القناة: الشكل، طقم الإيموجي، سطر أعلى وأسفل كل خبر، وسطر «يؤثر على» لأزواجك.">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div className="space-y-5">
          <Field label="شكل الخبر">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(Object.keys(NEWS_STYLES) as NewsStyle[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => set({ ...v, style: k })}
                  className={cn("rounded-lg border p-3 text-start text-sm transition-colors disabled:opacity-60", v.style === k ? "border-primary bg-primary/10" : "border-border hover:bg-secondary")}
                >
                  <span className="block font-semibold">{NEWS_STYLES[k].label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{NEWS_STYLES[k].desc}</span>
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="طقم الإيموجي">
              <select className={inputCls} value={v.theme} disabled={!canEdit} onChange={(e) => set({ ...v, theme: e.target.value as EmojiTheme })}>
                {(Object.keys(EMOJI_THEMES) as EmojiTheme[]).map((k) => (
                  <option key={k} value={k}>{`${EMOJI_THEMES[k].news || EMOJI_THEMES[k].up} ${EMOJI_THEMES[k].label}`}</option>
                ))}
              </select>
            </Field>
            <div className="space-y-3 pt-1">
              <Switch checked={v.openers} disabled={!canEdit} onChange={(openers) => set({ ...v, openers })} label="جملة افتتاحية تتبدّل" description="«من الأسواق:» «خبر يهمكم:»… حتى لا تتشابه المنشورات" />
              <Switch checked={v.auto_breaking} disabled={!canEdit} onChange={(auto_breaking) => set({ ...v, auto_breaking })} label="الخبر العاجل بشكل «شريط عاجل»" description="لا يطبق على الشكل الأصلي" />
            </div>
            <Field label="سطر أعلى كل خبر" hint="مثلاً اسم القناة أو شعارها النصي — يقبل **عريض** و[رابط](https://...)">
              <input className={inputCls} value={v.header} maxLength={200} disabled={!canEdit} onChange={(e) => set({ ...v, header: e.target.value })} placeholder="📡 QFX | أخبار الأسواق" />
            </Field>
            <Field label="سطر أسفل كل خبر" hint="مثلاً رابط القناة أو التسجيل">
              <input className={inputCls} value={v.footer} maxLength={200} disabled={!canEdit} onChange={(e) => set({ ...v, footer: e.target.value })} placeholder="تابعنا: @channel" />
            </Field>
          </div>

          <div className="rounded-lg border border-border p-4">
            <p className="mb-1 font-semibold">🎯 «يؤثر على» — أزواجك المهمة</p>
            <p className="mb-3 text-xs text-muted-foreground">
              اختر حتى {MAX_PAIRS} زوجاً. يُضاف لكل خبر سطر بالأزواج المتأثرة واتجاهها المتوقع (تقدير آلي من كلمات الخبر وليس توصية). يمكن أيضاً استعمال «يؤثر على» شرطاً في السيناريوهات.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(PAIRS).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => togglePair(k)}
                  className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-60", v.pairs.includes(k) ? "border-primary bg-primary/15 text-foreground" : "border-border text-muted-foreground hover:bg-secondary")}
                >
                  {p.label} <span dir="ltr" className="opacity-60">{k}</span>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <Switch
                checked={v.pairs_only}
                disabled={!canEdit || v.pairs.length === 0}
                onChange={(pairs_only) => set({ ...v, pairs_only })}
                label="انشر فقط الأخبار التي تؤثر على أزواجي"
                description="الأخبار الأخرى تظهر في سجل التدفق كـ«مُستبعد» بسبب «لا يؤثر على أزواجك»"
              />
            </div>
            <div className="mt-4">
              <Field label="جرّب عنواناً: على ماذا يؤثر؟">
                <input className={inputCls} value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="Fed signals rate cut as inflation cools" dir="auto" />
              </Field>
              {probe.trim() && (
                <div className="mt-2 text-sm">
                  {probeImpact.length ? (
                    <ul className="space-y-1">
                      {probeImpact.map((x) => (
                        <li key={x.pair}>
                          <span className={x.dir > 0 ? "text-emerald-500" : x.dir < 0 ? "text-red-500" : "text-muted-foreground"}>{x.dir > 0 ? "▲" : x.dir < 0 ? "▼" : "•"}</span>{" "}
                          {PAIRS[x.pair]?.label} <span dir="ltr" className="text-xs text-muted-foreground">{x.pair}</span>
                          {x.why && <span className="text-xs text-muted-foreground"> — {x.why}</span>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">لا تأثير واضح على {v.pairs.length ? "أزواجك" : "الأزواج المعروفة"}.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-medium">معاينة حيّة</p>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <input type="checkbox" checked={breaking} onChange={(e) => setBreaking(e.target.checked)} /> كخبر عاجل
            </label>
          </div>
          <TelegramPreview body={sample} />
          <p className="mt-2 text-[11px] text-muted-foreground">خبر تجريبي. إظهار الوسوم والمصدر يتبع قسم «الأخبار والمصادر».</p>
        </div>
      </div>
      {bar(canEdit)}
    </Section>
  );
}
