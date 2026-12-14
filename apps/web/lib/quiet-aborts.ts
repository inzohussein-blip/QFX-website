/**
 * "Error: aborted / ECONNRESET": الطرف الآخر قطع الاتصال قبل اكتمال الطلب.
 * في سجلات Railway كلها طلبات POST هجومية يقطعها جدار Railway (WAF) في منتصفها،
 * أو زائر أغلق الصفحة قبل اكتمال الرد — لا شيء فشل عندنا ولا زائر تأثر.
 * Next.js يطبع كل واحد منها كخطأ من 7 أسطر، فتُستبدل بسطر ملخّص واحد كل ساعة.
 */
export function isClientAbort(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const code = (e as NodeJS.ErrnoException).code;
  return e.message === "aborted" && (code === "ECONNRESET" || code === undefined);
}

let installed = false;

export function quietClientAborts(intervalMs = 60 * 60_000): void {
  if (installed) return;
  installed = true;
  let count = 0;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (args.some(isClientAbort)) {
      count++;
      return;
    }
    original(...args);
  };
  setInterval(() => {
    if (!count) return;
    console.log(`[qfx-web] ${count} request(s) aborted by the client or the Railway WAF in the last hour (harmless)`);
    count = 0;
  }, intervalMs).unref?.();
}
