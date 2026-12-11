"use client";

import { MessageCircle, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePoll } from "@/lib/use-poll";
import { useUser } from "@/lib/use-user";
import { cn, timeAgo } from "@/lib/utils";

interface Comment {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
  mine: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** نقاش تحت خبر أو توصية — يُحمَّل عند الفتح ويتحدّث كل 30 ثانية ما دام مفتوحاً والتبويب ظاهر */
export function CommentThread({ target, targetId }: { target: "news" | "signal"; targetId: string }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const user = useUser();
  const listRef = useRef<HTMLUListElement>(null);
  const available = UUID.test(targetId);

  const loadComments = useCallback(
    () =>
      fetch(`/api/comments?target=${target}&id=${targetId}`, { cache: "no-cache" })
        .then((r) => r.json())
        .then((d: { comments: Comment[] }) => setComments(d.comments))
        .catch(() => setComments((p) => p ?? [])),
    [target, targetId],
  );
  // تحميل فور فتح النقاش، ثم تحديث كل دقيقة (يتوقف عند غياب الزائر؛ 304 إن لم يتغيّر شيء)
  useEffect(() => {
    if (open && available) void loadComments();
  }, [open, available, loadComments]);
  usePoll(loadComments, 60_000, { enabled: open && available });

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [comments?.length]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!user || !text) return;
    setSending(true);
    setError("");
    const r = await fetch("/api/comments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target, id: targetId, body: text }) });
    const d = (await r.json().catch(() => ({}))) as { comment?: Comment; error?: string };
    setSending(false);
    if (!d.comment) {
      setError(d.error === "rate" ? "تعليقات كثيرة، انتظر دقيقة" : "تعذّر إرسال التعليق");
      return;
    }
    setBody("");
    setComments((prev) => [...(prev ?? []), d.comment!]);
  }

  async function remove(id: string) {
    const r = await fetch(`/api/comments?cid=${id}`, { method: "DELETE" });
    if (r.ok) setComments((prev) => prev?.filter((c) => c.id !== id) ?? null);
  }

  return (
    <div className="mt-3 border-t border-border pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        aria-expanded={open}
      >
        <MessageCircle className="h-4 w-4" />
        {open ? "إخفاء النقاش" : comments?.length ? `النقاش (${comments.length})` : "النقاش"}
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {!available ? (
            <p className="text-xs text-muted-foreground">النقاش متاح بعد ربط قاعدة البيانات.</p>
          ) : comments === null ? (
            <p className="text-xs text-muted-foreground">جارٍ التحميل...</p>
          ) : (
            <ul ref={listRef} className="max-h-72 space-y-2 overflow-y-auto">
              {comments.map((c) => (
                <li key={c.id} className="rounded-md bg-secondary/60 px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">{c.author_name}</span>
                    <span className="flex items-center gap-2">
                      {timeAgo(c.created_at)}
                      {c.mine && (
                        <button onClick={() => remove(c.id)} className="inline-flex min-h-11 items-center px-2 hover:text-destructive">
                          حذف
                        </button>
                      )}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6">{c.body}</p>
                </li>
              ))}
              {!comments.length && <li className="text-xs text-muted-foreground">كن أول من يعلّق.</li>}
            </ul>
          )}

          {available &&
            (user ? (
              <form onSubmit={submit} className="flex items-end gap-2">
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={1}
                  maxLength={2000}
                  placeholder="اكتب تعليقاً..."
                  className="min-h-10 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="submit"
                  disabled={sending || !body.trim()}
                  aria-label="إرسال"
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground transition-opacity",
                    (sending || !body.trim()) && "opacity-50",
                  )}
                >
                  <SendHorizontal className="h-4 w-4 rotate-180" />
                </button>
              </form>
            ) : user === null ? (
              <p className="text-xs text-muted-foreground">
                <Link href="/account" className="text-primary hover:underline">
                  احصل على رقمك المجاني
                </Link>{" "}
                للمشاركة في النقاش.
              </p>
            ) : null)}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
