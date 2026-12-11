import { readFileSync } from "node:fs";
import { totalmem } from "node:os";

/** استهلاك الخدمة الحالية: ذاكرة العملية وحد الحاوية (cgroup على Railway) ونسبة المعالج منذ آخر قراءة */
export interface Usage {
  rss_mb: number;
  heap_mb: number;
  container_mb: number | null; // ما تستهلكه الحاوية كاملة
  limit_mb: number | null; // حد الذاكرة (Railway يضعه حسب الخطة)
  cpu_pct: number; // من نواة واحدة
  uptime_s: number;
  node: string;
}

const MB = 1048576;
const read = (f: string) => {
  try {
    return readFileSync(f, "utf8").trim();
  } catch {
    return null;
  }
};
const num = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

let prev = { at: Date.now(), cpu: process.cpuUsage() };

export function readUsage(): Usage {
  const now = Date.now();
  const cpu = process.cpuUsage();
  const secs = (now - prev.at) / 1000;
  const used = (cpu.user - prev.cpu.user + cpu.system - prev.cpu.system) / 1e6;
  prev = { at: now, cpu };
  const limit = num(read("/sys/fs/cgroup/memory.max")) ?? num(read("/sys/fs/cgroup/memory/memory.limit_in_bytes"));
  const current = num(read("/sys/fs/cgroup/memory.current")) ?? num(read("/sys/fs/cgroup/memory/memory.usage_in_bytes"));
  const m = process.memoryUsage();
  return {
    rss_mb: Math.round(m.rss / MB),
    heap_mb: Math.round(m.heapUsed / MB),
    container_mb: current === null ? null : Math.round(current / MB),
    // قيم v1 الضخمة تعني «بلا حد»
    limit_mb: limit !== null && limit < totalmem() * 4 ? Math.round(limit / MB) : null,
    cpu_pct: secs > 1 ? Math.round((used / secs) * 1000) / 10 : 0,
    uptime_s: Math.round(process.uptime()),
    node: process.version,
  };
}

/** نسبة الذاكرة من الحد (أو null إذا لا يوجد حد معروف) */
export function memoryPressure(u: Usage): number | null {
  if (!u.limit_mb) return null;
  return (u.container_mb ?? u.rss_mb) / u.limit_mb;
}
