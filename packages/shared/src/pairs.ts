// «يؤثر على»: أي الأزواج يحرّكها الخبر وباتجاه تقديري (منقول من Spir-Telegrambot، تحليل كلمات وليس توصية)
/* eslint-disable no-useless-escape */

const re = (en: string[], ar: string[] = []) => new RegExp(`(?:^|[^a-z0-9])(?:${en.join("|")})(?=[^a-z0-9]|$)|${ar.join("|") || "(?!)"}`, "i");

export interface PairDef {
  label: string;
  cur: string[];
  markets: string[];
  own: RegExp;
}

export const PAIRS: Record<string, PairDef> = {
  XAUUSD: { label: '🥇 الذهب', cur: ['USD'], markets: ['gold', 'usd'], own: re(['gold', 'xau', 'xauusd', 'bullion', 'precious metals?'], ['الذهب', 'المعدن الأصفر', 'المعادن النفيسة', 'المعادن الثمينة']) },
  XAGUSD: { label: '🥈 الفضة', cur: ['USD'], markets: ['gold', 'usd'], own: re(['silver', 'xag', 'xagusd'], ['الفضة']) },
  EURUSD: { label: '🇪🇺 اليورو/دولار', cur: ['EUR', 'USD'], markets: ['forex', 'usd'], own: re(['euro', 'eur', 'eurusd', 'ecb', 'lagarde', 'eurozone', 'euro area'], ['اليورو', 'المركزي الأوروبي', 'لاغارد', 'منطقة اليورو']) },
  GBPUSD: { label: '🇬🇧 الإسترليني/دولار', cur: ['GBP', 'USD'], markets: ['forex', 'usd'], own: re(['pound', 'sterling', 'gbp', 'gbpusd', 'boe', 'bank of england', 'bailey'], ['الإسترليني', 'الاسترليني', 'بنك إنجلترا', 'الجنيه']) },
  USDJPY: { label: '🇯🇵 دولار/ين', cur: ['USD', 'JPY'], markets: ['forex', 'usd'], own: re(['yen', 'jpy', 'usdjpy', 'boj', 'bank of japan', 'ueda'], ['الين', 'بنك اليابان']) },
  USDCHF: { label: '🇨🇭 دولار/فرنك', cur: ['USD', 'CHF'], markets: ['forex', 'usd'], own: re(['franc', 'chf', 'usdchf', 'snb'], ['الفرنك', 'المركزي السويسري']) },
  AUDUSD: { label: '🇦🇺 أسترالي/دولار', cur: ['AUD', 'USD'], markets: ['forex', 'usd'], own: re(['aussie', 'aud', 'audusd', 'rba'], ['الأسترالي', 'الاسترالي']) },
  USDCAD: { label: '🇨🇦 دولار/كندي', cur: ['USD', 'CAD'], markets: ['forex', 'usd', 'oil'], own: re(['loonie', 'cad', 'usdcad', 'boc', 'bank of canada'], ['الكندي']) },
  NZDUSD: { label: '🇳🇿 نيوزلندي/دولار', cur: ['NZD', 'USD'], markets: ['forex', 'usd'], own: re(['kiwi', 'nzd', 'nzdusd', 'rbnz'], ['النيوزلندي']) },
  USOIL: { label: '🛢 نفط WTI', cur: ['USD'], markets: ['oil'], own: re(['oil', 'crude', 'wti', 'opec\\+?', 'barrels?', 'eia', 'inventories', 'petroleum'], ['النفط', 'الخام', 'أوبك', 'برميل', 'مخزونات']) },
  UKOIL: { label: '🛢 نفط برنت', cur: ['USD'], markets: ['oil'], own: re(['oil', 'crude', 'brent', 'opec\\+?', 'barrels?'], ['النفط', 'برنت', 'الخام', 'أوبك']) },
  US30: { label: '🏛 داو جونز', cur: ['USD'], markets: ['stocks', 'usd'], own: re(['dow', 'djia', 'us30', 'wall street', 'stocks', 'equities'], ['داو جونز', 'وول ستريت', 'الأسهم الأمريكية']) },
  NAS100: { label: '💻 ناسداك', cur: ['USD'], markets: ['stocks', 'usd'], own: re(['nasdaq', 'nas100', 'tech stocks', 'nvidia', 'apple', 'microsoft'], ['ناسداك', 'أسهم التكنولوجيا']) },
  SPX500: { label: '📊 S&P 500', cur: ['USD'], markets: ['stocks', 'usd'], own: re(['s&p', 'spx', 'sp500', 's&p 500', 'wall street'], ['ستاندرد آند بورز', 'وول ستريت']) },
  GER40: { label: '🇩🇪 داكس', cur: ['EUR'], markets: ['stocks'], own: re(['dax', 'ger40', 'german stocks'], ['داكس', 'الأسهم الألمانية']) },
  BTCUSD: { label: '₿ بيتكوين', cur: ['USD'], markets: ['crypto'], own: re(['bitcoin', 'btc', 'crypto'], ['بيتكوين', 'البيتكوين', 'العملات الرقمية', 'العملات المشفرة']) },
  ETHUSD: { label: 'Ξ إيثيريوم', cur: ['USD'], markets: ['crypto'], own: re(['ethereum', 'eth', 'ether'], ['إيثيريوم', 'الإيثيريوم']) },
  DXY: { label: '💵 مؤشر الدولار', cur: ['USD'], markets: ['usd'], own: re(['dollar index', 'dxy', 'greenback'], ['مؤشر الدولار']) },
};

// ===== الخبر يأثر على شنو؟ =====
const USD = re(['dollar', 'usd', 'greenback', 'dxy', 'fed', 'fomc', 'powell', 'treasury', 'treasuries', 'u\\.s\\.', 'us', 'american', 'payrolls?', 'nfp', 'cpi', 'pce', 'jobless'], ['الدولار', 'الفيدرالي', 'الفدرالي', 'باول', 'الأمريكي', 'الأمريكية', 'الخزانة', 'الوظائف الأمريكية']);
const GEO = re(['war', 'attack', 'missile', 'strike', 'invasion', 'sanctions', 'iran', 'israel', 'russia', 'ukraine', 'red sea', 'houthi', 'middle east', 'tensions?', 'conflict'], ['الحرب', 'هجوم', 'صواريخ', 'صاروخ', 'غزو', 'عقوبات', 'إيران', 'إسرائيل', 'روسيا', 'أوكرانيا', 'البحر الأحمر', 'الحوثي', 'الشرق الأوسط', 'توترات', 'التوتر', 'نزاع']);
const PEACE = re(['ceasefire', 'truce', 'peace deal', 'de-escalation'], ['وقف إطلاق النار', 'هدنة', 'اتفاق سلام', 'تهدئة']);
const HAWK = re(['hawkish', 'rate hikes?', 'raises? rates', 'hotter', 'higher than expected', 'beats? expectations', 'strong jobs', 'tightening', 'inflation (?:rises|jumps|accelerates|surges)'], ['تشديد', 'رفع الفائدة', 'يرفع الفائدة', 'أعلى من المتوقع', 'تسارع التضخم', 'ارتفاع التضخم', 'وظائف قوية']);
const DOVE = re(['dovish', 'rate cuts?', 'cuts? rates', 'cooler', 'lower than expected', 'miss(?:es)? expectations', 'weak jobs', 'easing', 'inflation (?:cools|eases|slows|falls)', 'jobless claims (?:rise|jump)'], ['تيسير', 'خفض الفائدة', 'يخفض الفائدة', 'أقل من المتوقع', 'تباطؤ التضخم', 'تراجع التضخم', 'وظائف ضعيفة']);
const UP = re(['rises?', 'rose', 'gains?', 'jumps?', 'surges?', 'soars?', 'climbs?', 'rall(?:y|ies)', 'higher', 'strengthens?', 'record high', 'advances?', 'rebounds?'], ['يرتفع', 'ترتفع', 'ارتفع', 'ارتفعت', 'ارتفاع', 'يصعد', 'تصعد', 'صعود', 'يقفز', 'تقفز', 'قفزة', 'مكاسب', 'يتعافى', 'قياسي']);
const DOWN = re(['falls?', 'fell', 'drops?', 'slips?', 'slides?', 'declines?', 'plunges?', 'sinks?', 'tumbles?', 'lower', 'weakens?', 'retreats?', 'slumps?'], ['ينخفض', 'تنخفض', 'انخفض', 'انخفضت', 'انخفاض', 'يهبط', 'تهبط', 'هبوط', 'يتراجع', 'تتراجع', 'تراجع', 'خسائر', 'يخسر']);
const OIL_UP = re(['output cuts?', 'production cuts?', 'supply cuts?', 'inventor(?:y|ies) draws?', 'stockpiles? (?:fall|drop)', 'supply disruption'], ['خفض الإنتاج', 'تراجع المخزونات', 'انخفاض المخزونات', 'اضطراب الإمدادات']);
const OIL_DOWN = re(['output (?:hike|increase)', 'raises? output', 'inventor(?:y|ies) builds?', 'stockpiles? (?:rise|build|jump)', 'demand concerns?'], ['زيادة الإنتاج', 'ارتفاع المخزونات', 'زيادة المخزونات', 'مخاوف الطلب']);

const dirOf = (t: string) => { const u = UP.test(t); const d = DOWN.test(t); return u && !d ? 1 : d && !u ? -1 : 0; };
// اتجاه الكلمة بجملتها هي: "الذهب ينخفض مع صعود الدولار" ← الذهب ↓ والدولار ↑
const SPLIT = /\s(?:as|after|while|amid|on|despite|and|but|with)\s|[,;:،]|\s(?:مع|بعد|بينما|وسط|بسبب|رغم|لكن)\s/i;
function dirNear(t: string, rx: RegExp): number {
  const m = rx.exec(t);
  if (!m) return 0;
  const rest = t.slice(m.index);
  const cut = rest.slice(1).search(SPLIT);
  const clause = cut === -1 ? rest : rest.slice(0, cut + 1);
  const d = dirOf(clause);
  if (d) return d;
  // الفعل قبل الاسم ("تراجع الذهب")
  const before = t.slice(0, m.index).split(SPLIT).pop() || "";
  return dirOf(before);
}
// البنوك المركزية غير الأمريكية: نبرتها تخص عملتها هي
const CB: [RegExp, string][] = [
  [re(['ecb', 'lagarde'], ['المركزي الأوروبي', 'لاغارد']), 'EUR'], [re(['boe', 'bank of england', 'bailey'], ['بنك إنجلترا']), 'GBP'],
  [re(['boj', 'bank of japan', 'ueda'], ['بنك اليابان']), 'JPY'], [re(['snb'], ['المركزي السويسري']), 'CHF'],
  [re(['rba'], ['المركزي الأسترالي']), 'AUD'], [re(['boc', 'bank of canada'], ['بنك كندا']), 'CAD'], [re(['rbnz'], ['المركزي النيوزلندي']), 'NZD'],
];
const FED = re(['fed', 'fomc', 'powell', 'federal reserve'], ['الفيدرالي', 'الفدرالي', 'باول']);

// العوامل من نص الخبر: الدولار (+ أقوى)، المخاطرة (+ هروب للأمان)، النفط
function factors(t: string) {
  // نبرة بنك مركزي غير أمريكي (بدون ذكر الفيدرالي) تخص عملته، مو الدولار
  const tone = HAWK.test(t) ? 1 : DOVE.test(t) ? -1 : 0;
  const cb = !FED.test(t) && CB.find(([rx]) => rx.test(t));
  const local = cb && tone ? { cur: cb[1], dir: tone } : null;
  let usd = USD.test(t) ? dirNear(t, re(['dollar', 'usd', 'greenback', 'dxy', 'treasury yields?'], ['الدولار', 'عوائد الخزانة'])) : 0;
  if (!usd && !local && tone && (USD.test(t) || FED.test(t) || !cb)) usd = tone;
  const riskOff = GEO.test(t) && !PEACE.test(t) ? 1 : PEACE.test(t) ? -1 : 0;
  let oil = OIL_UP.test(t) ? 1 : OIL_DOWN.test(t) ? -1 : 0;
  if (!oil && PAIRS.USOIL.own.test(t)) oil = dirNear(t, PAIRS.USOIL.own);
  if (!oil && riskOff && /middle east|iran|red sea|houthi|الشرق الأوسط|إيران|البحر الأحمر|الحوثي/i.test(t)) oil = riskOff;
  return { usd, riskOff, oil, local };
}
// تأثير كل عامل على الزوج: [الدولار، المخاطرة، النفط]
const SENS: Record<string, [number, number, number]> = {
  XAUUSD: [-1, 1, 0], XAGUSD: [-1, 1, 0], EURUSD: [-1, 0, 0], GBPUSD: [-1, 0, 0], USDJPY: [1, -1, 0], USDCHF: [1, -1, 0],
  AUDUSD: [-1, -1, 0], USDCAD: [1, 0, -1], NZDUSD: [-1, -1, 0], USOIL: [0, 0, 1], UKOIL: [0, 0, 1], US30: [0, -1, 0], NAS100: [0, -1, 0],
  SPX500: [0, -1, 0], GER40: [0, -1, 0], BTCUSD: [-1, -1, 0], ETHUSD: [-1, -1, 0], DXY: [1, 0, 0],
};

// يرجع [{ pair, dir: 1|-1|0, why }] للأزواج اللي الخبر يخصها
export interface PairImpact {
  pair: string;
  dir: number;
  why: string;
}

export function newsImpact(text = '', pairs: string[] = []): PairImpact[] {
  const t = String(text).toLowerCase();
  const f = factors(t);
  const out: PairImpact[] = [];
  for (const p of pairs) {
    const meta = PAIRS[p];
    if (!meta) continue;
    const own = meta.own.test(t);
    const [su, sr, so] = SENS[p] || [0, 0, 0];
    const localHit = f.local && meta.cur.includes(f.local.cur);
    const touches = own || localHit || (su && (USD.test(t) || (f.usd && !f.local))) || (sr && f.riskOff) || (so && f.oil);
    if (!touches) continue;
    // الخبر يذكر الزوج نفسه ويّا اتجاه بجملته: هذا الأوضح
    let dir = own && !localHit ? dirNear(t, meta.own) : 0;
    let why = dir ? 'حركة السعر نفسه' : '';
    if (!dir && localHit) {
      // عملة الأساس (أول ثلاث حروف) أقوى ← الزوج يصعد
      dir = p.startsWith(f.local!.cur) ? f.local!.dir : -f.local!.dir;
      why = f.local!.dir > 0 ? `نبرة متشددة لـ${f.local!.cur}` : `نبرة ميسّرة لـ${f.local!.cur}`;
    }
    if (!dir) {
      const score = su * f.usd + sr * f.riskOff + so * f.oil;
      dir = Math.sign(score);
      why = !dir ? '' : su && f.usd ? (f.usd > 0 ? 'دولار أقوى' : 'دولار أضعف') : sr && f.riskOff ? (f.riskOff > 0 ? 'هروب للأمان' : 'تهدئة') : f.oil > 0 ? 'دعم للنفط' : 'ضغط على النفط';
    }
    out.push({ pair: p, dir, why });
  }
  return out;
}
