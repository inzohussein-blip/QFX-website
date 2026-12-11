import { SiteLinksEditor } from "@/components/admin/site-links-editor";
import { PageHeader } from "@/components/admin/ui";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { getSavedLinks } from "@/lib/site-settings";

export const metadata = { title: "الروابط والتواصل" };

export default async function ContactLinksPage() {
  const ctx = (await getAdminContext())!;
  const saved = await getSavedLinks();
  const env = {
    referralUrl: process.env.NEXT_PUBLIC_IB_REFERRAL_URL,
    brokerName: process.env.NEXT_PUBLIC_BROKER_NAME,
    telegramUrl: process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL,
  };
  return (
    <>
      <PageHeader
        title="الروابط والتواصل"
        description="رابط الإحالة واسم الوسيط وقناة تيليجرام، ووسائل التواصل التي تظهر في تذييل الموقع. يُطبَّق الحفظ على الموقع فوراً."
      />
      <SiteLinksEditor initial={saved} env={env} canEdit={canEdit(ctx.role)} />
    </>
  );
}
