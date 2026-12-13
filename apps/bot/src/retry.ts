/**
 * يعيد محاولة عملية فشلت بسبب خطأ عابر (شبكة مثلاً) بفواصل زمنية متزايدة.
 * delays: الانتظار قبل كل محاولة إضافية (عددها = عدد المحاولات الإضافية).
 */
export async function retry<T>(
  fn: () => Promise<T>,
  delays: number[],
  onRetry?: (attempt: number, error: unknown) => void,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms).unref()),
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt > delays.length) throw e;
      onRetry?.(attempt, e);
      await sleep(delays[attempt - 1]);
    }
  }
}
