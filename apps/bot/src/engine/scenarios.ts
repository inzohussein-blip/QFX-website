import { escapeHtml, scenarioMatches, SCENARIO_ACTIONS, type BotSettings, type ScenarioFields, type ScenarioLogEntry, type ScenarioTrigger } from "@qfx/shared";
import { db } from "../db";
import { telegramAdmins } from "./approvals";
import { getState, setState } from "./config";
import type { PostRow } from "./types";

const LOG_MAX = 100;

export interface ScenarioEvent {
  trigger: ScenarioTrigger;
  title: string;
  fields: ScenarioFields;
  /** المنشور كما سيُنشر (للنشر في أماكن محددة وللـ webhook) */
  post?: { kind: PostRow["kind"]; body: string; format: "markup" | "html"; photo_url?: string | null; disclaimer?: boolean; external_id?: string | null };
}

export interface ScenarioOutcome {
  stop: string | null; // اسم السيناريو الذي أوقف المعالجة العادية
  approval: string | null; // اسم السيناريو الذي طلب الموافقة
  ran: number;
}

const stripTags = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\*\*|__/g, "");

/** يشغّل كل سيناريو مفعّل يطابق الحدث. الأخطاء تُسجَّل ولا توقف المسار العادي */
export async function runScenarios(s: BotSettings, ev: ScenarioEvent, publish?: (postId: string) => Promise<unknown>): Promise<ScenarioOutcome> {
  const list = (s.scenarios ?? []).filter((x) => x.enabled && x.trigger === ev.trigger && scenarioMatches(x, ev.fields));
  const out: ScenarioOutcome = { stop: null, approval: null, ran: list.length };
  if (!list.length) return out;
  const log: ScenarioLogEntry[] = [];
  for (const sc of list) {
    const done: ScenarioLogEntry["actions"] = [];
    const errors: string[] = [];
    for (const a of sc.actions) {
      try {
        if (a.type === "stop") {
          out.stop ??= sc.name;
        } else if (a.type === "approval") {
          out.approval ??= sc.name;
        } else if (a.type === "notify") {
          await telegramAdmins(`⚡ <b>${escapeHtml(sc.name)}</b>\n${a.text ? `${escapeHtml(a.text)}\n` : ""}${escapeHtml(ev.title)}`);
        } else if (a.type === "webhook" && a.url) {
          const r = await fetch(a.url, {
            method: "POST",
            headers: { "content-type": "application/json", "user-agent": "qfx-bot" },
            body: JSON.stringify({
              scenario: sc.name,
              trigger: ev.trigger,
              title: ev.title,
              fields: ev.fields,
              text: ev.post ? stripTags(ev.post.body) : null,
              at: new Date().toISOString(),
            }),
            signal: AbortSignal.timeout(8000),
            redirect: "error",
          });
          if (!r.ok) throw new Error(`رد ${r.status}`);
        } else if (a.type === "post" && ev.post && a.targets?.length) {
          const prefix = a.prefix?.trim();
          const body = prefix ? `${ev.post.format === "html" ? escapeHtml(prefix) : prefix}\n\n${ev.post.body}` : ev.post.body;
          const { data, error } = await db()
            .from("posts")
            .insert({
              kind: ev.post.kind,
              status: "scheduled",
              title: ev.title.slice(0, 300),
              body: body.slice(0, 4000),
              format: ev.post.format,
              photo_url: ev.post.photo_url ?? null,
              disclaimer: ev.post.disclaimer ?? false,
              source: `⚡ ${sc.name}`,
              external_id: ev.post.external_id ? `sc:${sc.id}:${ev.post.external_id}`.slice(0, 300) : null,
              targets: a.targets,
              reason: `سيناريو: ${sc.name}`,
              scheduled_at: new Date().toISOString(),
            })
            .select("id")
            .single();
          if (error) {
            if (error.code !== "23505") throw new Error(error.message); // نُشر سابقاً لنفس العنصر
          } else if (publish) {
            await publish(data.id);
          }
        } else {
          continue;
        }
        done.push(a.type);
      } catch (e) {
        errors.push(`${SCENARIO_ACTIONS[a.type].label}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200));
      }
    }
    log.push({ at: new Date().toISOString(), id: sc.id, name: sc.name, trigger: ev.trigger, title: ev.title.slice(0, 160), actions: done, error: errors.join(" • ") || null });
  }
  try {
    const prev = await getState<ScenarioLogEntry[]>("scenario_log", []);
    await setState("scenario_log", [...log.reverse(), ...prev].slice(0, LOG_MAX));
  } catch (e) {
    console.error("[scenarios] log", e);
  }
  return out;
}
