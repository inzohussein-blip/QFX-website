/**
 * ماسحات الثغرات: لا تقرأ الموقع أبداً، بل تبحث عن أسرار مسرّبة (/.env و/.git/config)
 * ولوحات إدارة وسكربتات PHP — مئات الطلبات يومياً (391 خطأ 404 في يوم واحد على Railway).
 * كل طلب منها كان يرسم صفحة "غير موجود" كاملة؛ الآن ترجع 404 فارغة من الـ proxy قبل أي معالجة.
 * (نفس الحل المطبّق في fx-partners: src/lib/bots.ts)
 */
export const SCANNER_AGENTS = [
  "TLM-Audit-Scanner",
  "l9scan",
  "l9explore",
  "leakix",
  "zgrab",
  "Nuclei",
  "sqlmap",
  "masscan",
  "Nikto",
  "CensysInspect",
  "Expanse",
  "InternetMeasurement",
  "WPScan",
] as const;

const scannerAgent = new RegExp(SCANNER_AGENTS.map((a) => a.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|"), "i");

// مسارات لا توجد في هذا الموقع: ملفات/مجلدات تبدأ بنقطة في أي مستوى (عدا /.well-known)،
// سكربتات خادم، وفحوصات لوحات الإدارة الشائعة (ووردبريس، phpMyAdmin...).
const scannerPath =
  /\/\.(?!well-known\/)[^/]|\.php\d?\/|^\/(?:wp-|wordpress|phpmyadmin|pma|cgi-bin|server-status|server-info|actuator|vendor\/phpunit|_profiler|_environment|phpinfo|xmlrpc|owa\/|ecp\/|boaform|HNAP1|solr\/|telescope\/)|\.(?:php\d?|aspx?|jsp|cgi|env|sql|bak|old|ini|ya?ml|log|swp|DS_Store)$/i;

export function isScannerPath(path: string): boolean {
  return scannerPath.test(path);
}

export function isScanner(userAgent: string | null, path: string): boolean {
  return Boolean((userAgent && scannerAgent.test(userAgent)) || scannerPath.test(path));
}
