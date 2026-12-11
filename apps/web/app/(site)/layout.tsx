import { Analytics } from "@/components/analytics";
import { PwaRegister } from "@/components/pwa-register";
import { InstallNudge, IosInstallSheet } from "@/components/pwa/install";
import { PushNudge } from "@/components/pwa/push-nudge";
import { BottomNav } from "@/components/bottom-nav";
import { ConsentBanner } from "@/components/consent/banner";
import { ConsentProvider } from "@/components/consent/provider";
import { AnnouncementBar, SiteEditorProvider } from "@/components/site-editor/editor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemePreviewBar } from "@/components/theme-preview-bar";
import { TickerTape } from "@/components/ticker-tape";
import { JsonLd, organizationLd, websiteLd } from "@/lib/jsonld";
import { getSiteContent, getSiteLinks } from "@/lib/site-settings";
import { SiteLinksProvider } from "@/components/site-links-provider";
import { LiveQuotesProvider } from "@/components/market/live-quotes";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [content, links] = await Promise.all([getSiteContent(), getSiteLinks()]);
  return (
    <ConsentProvider>
    <LiveQuotesProvider>
    <SiteLinksProvider links={links}>
    <SiteEditorProvider initial={content}>
      <div className="pb-[calc(56px+env(safe-area-inset-bottom))] md:pb-0">
        <JsonLd data={[organizationLd(), websiteLd()]} />
        <AnnouncementBar />
        <TickerTape />
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter links={links} />
        <BottomNav />
        <ThemePreviewBar />
        <ConsentBanner />
        <Analytics />
        <PwaRegister />
        <InstallNudge />
        <PushNudge />
        <IosInstallSheet />
      </div>
    </SiteEditorProvider>
    </SiteLinksProvider>
    </LiveQuotesProvider>
    </ConsentProvider>
  );
}
