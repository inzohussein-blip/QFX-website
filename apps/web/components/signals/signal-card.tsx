import { ASSET_LABEL, DIRECTION_LABEL, STATUS_LABEL, riskReward, type Signal } from "@qfx/shared";
import { Ban, CircleCheck, CircleX, Hourglass, Lock, Radio, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CommentThread } from "@/components/community/comment-thread";
import { SymbolLogo } from "@/components/market/symbol-logo";
import { CopyLevelsButton } from "./copy-levels";
import { cn, formatPrice, timeAgo } from "@/lib/utils";
import { marketHref } from "@/config/markets";

export function statusVariant(status: Signal["status"]) {
  switch (status) {
    case "tp_hit":
      return "success" as const;
    case "sl_hit":
      return "danger" as const;
    case "open":
      return "info" as const;
    case "pending":
      return "gold" as const;
    default:
      return "outline" as const;
  }
}

/** حالة التوصية من أول نظرة: لون + أيقونة + خط جانبي ملوّن على البطاقة */
const STATUS_LOOK: Record<Signal["status"], { icon: LucideIcon; chip: string; edge: string }> = {
  open: { icon: Radio, chip: "bg-primary/12 text-primary", edge: "border-s-primary" },
  pending: { icon: Hourglass, chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400", edge: "border-s-amber-500" },
  tp_hit: { icon: CircleCheck, chip: "bg-success/15 text-up", edge: "border-s-success" },
  sl_hit: { icon: CircleX, chip: "bg-destructive/15 text-down", edge: "border-s-destructive" },
  closed: { icon: Lock, chip: "bg-secondary text-muted-foreground", edge: "border-s-border" },
  cancelled: { icon: Ban, chip: "bg-secondary text-muted-foreground", edge: "border-s-border" },
};

export function StatusChip({ status, className }: { status: Signal["status"]; className?: string }) {
  const look = STATUS_LOOK[status] ?? STATUS_LOOK.closed;
  const Icon = look.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-xs font-bold", look.chip, className)}>
      <Icon className={cn("h-3.5 w-3.5", status === "open" && "animate-pulse")} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

function Level({ label, value, tone }: { label: string; value: number | null; tone?: string }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="min-w-0">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className={cn("num mt-0.5 truncate text-[17px] font-semibold", tone)}>{formatPrice(value)}</p>
    </div>
  );
}

/** بطاقة توصية بأسلوب "الأفكار": رأس بالشعار والرمز، ومستويات مسطّحة كإحصائيات */
export function SignalCard({ signal, withComments = false }: { signal: Signal; withComments?: boolean }) {
  const buy = signal.direction === "BUY";
  const rr = riskReward({
    entry_price: Number(signal.entry_price),
    stop_loss: Number(signal.stop_loss),
    take_profit_1: Number(signal.take_profit_1),
  });
  const tps = [signal.take_profit_2, signal.take_profit_3].filter((x) => x !== null && x !== undefined);
  const levelsText = [
    `${signal.symbol} ${DIRECTION_LABEL[signal.direction]}`,
    `الدخول: ${formatPrice(signal.entry_price)}`,
    `وقف الخسارة: ${formatPrice(signal.stop_loss)}`,
    `الهدف 1: ${formatPrice(signal.take_profit_1)}`,
    ...tps.map((x, i) => `الهدف ${i + 2}: ${formatPrice(x as number)}`),
  ].join("\n");
  return (
    <article className={cn("animate-fade-in rounded-xl border border-s-4 border-border p-4 transition-colors hover:border-input", (STATUS_LOOK[signal.status] ?? STATUS_LOOK.closed).edge)}>
      <div className="flex items-center gap-3">
        <SymbolLogo symbol={signal.symbol} size={36} />
        <div className="min-w-0 flex-1">
          <Link href={marketHref(signal.symbol)} className="num text-[17px] font-bold hover:text-primary">
            {signal.symbol}
          </Link>
          <p className="text-xs text-muted-foreground">
            {ASSET_LABEL[signal.asset_class]} • {timeAgo(signal.created_at)}
          </p>
        </div>
        <StatusChip status={signal.status} />
        <span className={cn("rounded px-2 py-0.5 text-xs font-bold", buy ? "bg-success text-on-success" : "bg-destructive text-on-destructive")}>
          {DIRECTION_LABEL[signal.direction]}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 border-y border-border py-3">
        <Level label="الدخول" value={signal.entry_price} />
        <Level label="وقف الخسارة" value={signal.stop_loss} tone="text-down" />
        <Level label="الهدف 1" value={signal.take_profit_1} tone="text-up" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        {rr ? (
          <span className="text-muted-foreground">
            العائد/المخاطرة <span className="num text-foreground">1:{rr}</span>
          </span>
        ) : null}
        {tps.length > 0 && (
          <span className="text-muted-foreground">
            أهداف إضافية <span className="num text-up">{tps.map((x) => formatPrice(x as number)).join(" / ")}</span>
          </span>
        )}
        {signal.result_pips === null && <CopyLevelsButton text={levelsText} className="ms-auto" />}
        {signal.result_pips !== null && (
          <span className={cn("num ms-auto font-bold", Number(signal.result_pips) >= 0 ? "text-up" : "text-down")}>
            {Number(signal.result_pips) > 0 ? "+" : ""}
            {signal.result_pips} نقطة
          </span>
        )}
      </div>
      {signal.notes && <p className="mt-3 text-sm leading-7 text-muted-foreground">{signal.notes}</p>}
      {withComments && <CommentThread target="signal" targetId={signal.id} />}
    </article>
  );
}
