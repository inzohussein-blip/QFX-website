import {
  CalendarSection, DestinationsSection, ExtrasSection, GeneralSection, GreetingsSection, HolidaysSection, NewsSection, TradingViewSection, WeeklySection,
} from "@/components/admin/settings/sections";
import { PresetsSection } from "@/components/admin/settings/presets-section";
import { loadHistory } from "@/lib/admin/settings-history";
import type { SavedPreset } from "@/lib/admin/settings-presets";
import { NewsStyleSection } from "@/components/admin/settings/news-style-section";
import { AppearanceSection } from "@/components/admin/settings/appearance-section";
import { PageHeader } from "@/components/admin/ui";
import { DEFAULT_THEME, isThemeId } from "@/config/themes";
import { APPEARANCE_KEY } from "@/lib/site-settings";
import { listMedia } from "@/lib/admin/media";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings, loadState } from "@/lib/admin/settings";

export const metadata = { title: "الإعدادات" };

const NAV = [
  ["appearance", "مظهر الموقع"],
  ["presets", "قوالب وسجل"],
  ["general", "عام"],
  ["destinations", "قنوات النشر"],
  ["news", "الأخبار والمصادر"],
  ["news_style", "شكل الخبر"],
  ["calendar", "الأجندة"],
  ["greetings", "التحيات"],
  ["weekly", "ملخص الأسبوع"],
  ["extras", "النظرة والنتائج والمشاهدات"],
  ["holidays", "العطل"],
  ["tradingview", "TradingView"],
] as const;

export default async function SettingsPage() {
  const ctx = (await getAdminContext())!;
  const s = await loadAdminSettings(ctx);
  const media = (await listMedia(ctx)).map((m) => m.url);
  const [history, saved] = await Promise.all([loadHistory(ctx), loadState<SavedPreset[]>(ctx, "presets", [])]);
  // بعد تطبيق قالب أو استرجاع: الأقسام تُبنى من جديد بالقيم الجديدة
  const rev = history[0]?.id ?? "0";
  const edit = canEdit(ctx.role);
  const { data: look } = await ctx.db.from("settings").select("value").eq("key", APPEARANCE_KEY).maybeSingle();
  const lookTheme = (look?.value as { theme?: unknown } | null)?.theme;
  const theme = isThemeId(lookTheme) ? lookTheme : DEFAULT_THEME;
  const pub = process.env.BOT_PUBLIC_URL?.replace(/\/$/, "");
  const tvSecret = process.env.TRADINGVIEW_WEBHOOK_SECRET;
  const webhookUrl = pub ? `${pub}/webhooks/tradingview?secret=${tvSecret && ctx.role === "admin" ? tvSecret : "•••"}` : null;
  return (
    <>
      <PageHeader title="الإعدادات" description="مظهر الموقع، وكل ما يتحكم بالبوت: أين ينشر، ماذا ينشر، ومتى. تغييرات البوت تُطبّق خلال دقيقة بدون إعادة تشغيل." />
      <nav className="sticky top-16 z-30 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border bg-background/90 px-4 py-2 backdrop-blur-sm md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        {NAV.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
            {label}
          </a>
        ))}
      </nav>
      <div className="space-y-6" key={rev}>
        <PresetsSection saved={saved} history={history} timezone={s.general.timezone} canEdit={edit} />
        <AppearanceSection current={theme} canEdit={ctx.role === "admin"} />
        <GeneralSection initial={s.general} canEdit={edit} />
        <DestinationsSection initial={s.destinations} canEdit={edit} />
        <NewsSection initial={s.news} canEdit={edit} />
        <NewsStyleSection initial={s.news_style} news={s.news} canEdit={edit} />
        <CalendarSection initial={s.calendar} canEdit={edit} />
        <GreetingsSection initial={s.greetings} media={media} canEdit={edit} timezone={s.general.timezone} />
        <WeeklySection initial={s.weekly} canEdit={edit} />
        <ExtrasSection outlook={s.outlook} results={s.event_results} views={s.views} canEdit={edit} />
        <HolidaysSection initial={s.holidays} canEdit={edit} />
        <TradingViewSection initial={s.tradingview} webhookUrl={webhookUrl} canEdit={edit} />
      </div>
    </>
  );
}
