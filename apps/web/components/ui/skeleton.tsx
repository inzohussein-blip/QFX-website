import { cn } from "@/lib/utils";

/** إطار تحميل: شكل المحتوى القادم بدل شاشة فارغة */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-secondary", className)} />;
}

/** هيكل صفحة عامة: عنوان + بطاقات */
export function PageSkeleton({ cards = 6, variant = "cards" }: { cards?: number; variant?: "cards" | "list" | "chart" }) {
  return (
    <div className="container space-y-8 pb-8 pt-20 md:pt-24" role="status" aria-label="جارٍ التحميل">
      <div className="space-y-3">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      {variant === "chart" && <Skeleton className="h-[320px] w-full rounded-xl" />}
      {variant === "list" ? (
        <div className="space-y-3">
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-border py-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <Skeleton className="h-6 w-16" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="space-y-4 rounded-xl border border-border p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="ms-auto h-6 w-16 rounded-pill" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            </div>
          ))}
        </div>
      )}
      <span className="sr-only">جارٍ التحميل…</span>
    </div>
  );
}
