"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserClient } from "./supabase/client";

type Row = { id: string; created_at: string };

/** بعد هذه المدة في الخلفية نغلق الاتصال المباشر (توفير اتصالات Supabase Realtime المجانية: 200 متزامن) */
const IDLE_DISCONNECT_MS = 60_000;
/** إذا غاب الزائر أكثر من هذا نحدّث البيانات من الكاش عند عودته بدل أن تفوته تغييرات */
const STALE_AFTER_MS = 5 * 60_000;

/**
 * يحتفظ بقائمة صفوف ويحدّثها فورياً عبر Supabase Realtime (إضافة/تعديل/حذف).
 * الاتصال يُفتح فقط والتبويب ظاهر، ويُغلق بعد دقيقة في الخلفية، ويعود تلقائياً عند الرجوع.
 */
export function useRealtimeTable<T extends Row>(table: "signals" | "news", initial: T[], limit = 100) {
  const [rows, setRows] = useState<T[]>(initial);
  const [live, setLive] = useState(false);
  const router = useRouter();

  useEffect(() => setRows(initial), [initial]);

  useEffect(() => {
    const sb = getBrowserClient();
    if (!sb) return;
    let channel: ReturnType<typeof sb.channel> | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let hiddenAt = 0;

    const connect = () => {
      if (channel) return;
      channel = sb
        .channel(`realtime:${table}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
          setRows((prev) => {
            if (payload.eventType === "DELETE") return prev.filter((r) => r.id !== (payload.old as Row).id);
            const row = payload.new as T;
            const without = prev.filter((r) => r.id !== row.id);
            return [row, ...without].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit);
          });
        })
        .subscribe((status) => setLive(status === "SUBSCRIBED"));
    };
    const disconnect = () => {
      if (!channel) return;
      sb.removeChannel(channel);
      channel = null;
      setLive(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        idleTimer = setTimeout(disconnect, IDLE_DISCONNECT_MS);
      } else {
        if (idleTimer) clearTimeout(idleTimer);
        if (!channel && hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) router.refresh();
        connect();
      }
    };

    if (document.visibilityState === "visible") connect();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (idleTimer) clearTimeout(idleTimer);
      disconnect();
    };
  }, [table, limit, router]);

  return { rows, live };
}
