import {
  CalendarSection, DestinationsSection, ExtrasSection, GeneralSection, GreetingsSection, HolidaysSection, NewsSection, TradingViewSection, WeeklySection,
} from "@/components/admin/settings/sections";
import { PresetsSection } from "@/components/admin/settings/presets-section";
import { loadHistory } from "@/lib/admin/settings-history";
import { isSimpleMode, prefsKey } from "@/lib/admin/dashboard-layout";
import type { SavedPreset } from "@/lib/admin/settings-presets";
import { NewsStyleSection } from "@/components/admin/settings/news-style-section";
import { AppearanceSection } from "@/components/admin/settings/appearance-section";
import { PageHeader } from "@/components/admin/ui";
import { SettingsSearch } from "@/components/admin/settings/settings-search";
import { Newspaper, Palette, Plug, Send } from "lucide-react";
import { DEFAULT_THEME, isThemeId } from "@/config/themes";
import { APPEARANCE_KEY } from "@/lib/site-settings";
import { listMedia } from "@/lib/admin/media";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings, loadState } from "@/lib/admin/settings";

export const metadata = { title: "الإعدادات" };

// مجموعات الإعدادات (مثل لوحة fx-partners): شريط تبويبات بالأعلى وعنوان صغير فوق كل مجموعة
const GROUPS = [
  { id: "g-look", label: "المظهر والقوالب", icon: Palette },
  { id: "g-publish", label: "النشر والقنوات", icon: Send },
  { id: "g-content", label: "الأخبار والمحتوى", icon: Newspaper },
  { id: "g-links", label: "الربط", icon: Plug },
] as const;

function Group({ id, children }: { id: (typeof GROUPS)[number]["id"]; children: React.ReactNode }) {
  const g = GROUPS.find((x) => x.id === id)!;
  return (
    <div id={id} data-settings-group className="scroll-mt-32 space-y-4">
      <h2 className="flex items-center gap-2 pt-2 text-sm font-semibold text-muted-foreground">
        <g.icon className="h-4 w-4" /> {g.label}
      </h2>
      {children}
    </div>
  );
}

export default async function SettingsPage() {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const media = (await listMedia(ctx)).map((m) => m.url);
  const [history, saved, prefs] = await Promise.all([
    loadHistory(ctx),
    loadState<SavedPreset[]>(ctx, "presets", []),
    ctx.db.from("settings").select("value").eq("key", prefsKey(ctx.user.id)).maybeSingle(),
  ]);
  const simple = isSimpleMode(prefs.data?.value, ctx.role);
  // بعد تطبيق قالب أو استرجاع: الأقسام تُبنى من جديد بالقيم الجديدة
  const rev = history[0]?.id ?? "0";
  const edit = canEdit(ctx.role);
  const { data: look } = await ctx.db.from("settings").select("value").eq("key", APPEARANCE_KEY).maybeSingle();
  const lookTheme = (look?.value as { theme?: unknown } | null)?.theme;
  const theme = isThemeId(lookTheme) ? lookTheme : DEFAULT_THEME;
  const pub = process.env.BOT_PUBLIC_URL?.replace(/\/$/, "");
  const tvSecret = process.env.TRADINGVIEW_WEBHOOK_SECRET;
  // السر يوضع داخل نص الرسالة (JSON) لا في الرابط — الروابط تُحفظ في سجلات الطلبات
  const webhookUrl = pub ? `${pub}/webhooks/tradingview` : null;
  const tvSecretShown = tvSecret && ctx.role === "admin" ? tvSecret : "•••";
  const presets = <PresetsSection saved={saved} history={history} timezone={s.general.timezone} canEdit={edit} />;
  const appearance = <AppearanceSection current={theme} canEdit={ctx.role === "admin"} />;
  const publish = (
    <Group id="g-publish">
      <GeneralSection initial={s.general} canEdit={edit} />
      <DestinationsSection initial={s.destinations} canEdit={edit} />
      <HolidaysSection initial={s.holidays} canEdit={edit} />
    </Group>
  );
  const content = (
    <Group id="g-content">
      <NewsSection initial={s.news} canEdit={edit} />
      <NewsStyleSection initial={s.news_style} news={s.news} canEdit={edit} />
      <CalendarSection initial={s.calendar} canEdit={edit} />
      <GreetingsSection initial={s.greetings} media={media} canEdit={edit} timezone={s.general.timezone} />
      <WeeklySection initial={s.weekly} canEdit={edit} />
      <ExtrasSection outlook={s.outlook} results={s.event_results} canEdit={edit} />
    </Group>
  );
  const links = (
    <Group id="g-links">
      <TradingViewSection initial={s.tradingview} webhookUrl={webhookUrl} secret={tvSecretShown} canEdit={edit} />
    </Group>
  );
  return (
    <>
      <PageHeader title="الإعدادات" description="مظهر الموقع، وكل ما يتحكم بالبوت: أين ينشر، ماذا ينشر، ومتى. تغييرات البوت تُطبّق خلال دقيقة بدون إعادة تشغيل." />
      <SettingsSearch />
      <nav aria-label="أقسام الإعدادات" className="sticky top-16 z-30 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border bg-background/90 px-4 backdrop-blur-sm md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="-mb-px flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-sm text-muted-foreground hover:border-border hover:text-foreground">
            <g.icon className="h-4 w-4" /> {g.label}
          </a>
        ))}
      </nav>
      <div className="space-y-8" key={rev} data-settings-root>
        <Group id="g-look">
          {appearance}
          {presets}
        </Group>
        {simple ? (
          <>
            <p className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-7">
              <b>الوضع البسيط:</b> اختر قالباً جاهزاً من الأعلى (هادئ، متوازن، نشط، عطلة…) بدل تعديل كل إعداد يدوياً، وكل تغيير يُحفظ في السجل ويمكن التراجع عنه بضغطة.
              الإعدادات التفصيلية مطوية أدناه — أو أطفئ الوضع البسيط من أسفل القائمة الجانبية.
            </p>
            <details className="group rounded-2xl border border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 font-semibold">
                الإعدادات المتقدمة (للمختصين)
                <span className="text-muted-foreground transition-transform group-open:rotate-180">▾</span>
              </summary>
              <div className="space-y-8 border-t border-border p-4">
                {publish}
                {content}
                {links}
              </div>
            </details>
          </>
        ) : (
          <>
            {publish}
            {content}
            {links}
          </>
        )}
      </div>
    </>
  );
}
