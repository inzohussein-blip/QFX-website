import { Crown, LogOut, Send } from "lucide-react";
import type { Metadata } from "next";
import { getSiteLinks } from "@/lib/site-settings";
import Link from "next/link";
import { DEFAULT_TOPICS } from "@qfx/shared";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getClient } from "@/lib/auth/client";
import { getDb, isDbConfigured } from "@/lib/db";
import { getMarkets } from "@/lib/market-data";
import { InstallHint, RecoverForm, RegisterForm, TopicsPicker } from "@/components/account/client-app";
import { MemberAlerts, MyWatchlist, PushButton, type MemberAlert } from "@/components/account/member-tools";
import { logoutDevice } from "./actions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "حسابي", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("ar", { year: "numeric", month: "long", day: "numeric" });

export default async function AccountPage() {
  const links = await getSiteLinks();
  const client = await getClient();

  if (!client) {
    return (
      <div className="container max-w-xl space-y-6 py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold">احصل على رقمك في QFX</h1>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            سجّل مرة واحدة برقم هاتفك وبريدك لتحصل على رقم ثابت، واختر الأخبار والتوصيات التي تريد إشعاراتها على جوالك. مجاناً.
          </p>
        </div>
        <Card className="p-6">
          {isDbConfigured ? (
            <RegisterForm defaultTopics={DEFAULT_TOPICS} />
          ) : (
            <p className="text-center text-sm text-muted-foreground">التسجيل غير متاح في وضع المعاينة (اربط قاعدة البيانات أولاً).</p>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="font-bold">لديك رقم مسبقاً؟ (جهاز جديد)</h2>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">نرسل رمزاً لبريدك المسجّل لربط هذا الجهاز برقمك.</p>
          <RecoverForm />
        </Card>
      </div>
    );
  }

  const db = getDb()!;
  const [{ data: alerts }, { series }] = await Promise.all([
    db.from("member_alerts").select("id, symbol, direction, price, active, triggered_at").eq("client_id", client.id).order("created_at", { ascending: false }).limit(30),
    getMarkets(),
  ]);
  const markets = series.map((x) => ({ symbol: x.meta.symbol, name: x.meta.name, price: Number(x.last.toFixed(x.meta.digits)) }));
  const names = Object.fromEntries(markets.map((m) => [m.symbol, m.name]));

  return (
    <div className="container max-w-3xl space-y-6 py-10">
      {/* بطاقة الرقم الثابت */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-l from-primary/15 to-transparent p-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">أهلاً {client.full_name.split(" ")[0]} — رقمك الثابت</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="num text-3xl font-black tracking-wide" dir="ltr">{client.public_id}</span>
              <CopyButton value={client.public_id} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">عضو منذ {fmtDate(client.created_at)}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {client.paid ? (
              <Badge variant="info" className="gap-1 text-sm">
                <Crown className="h-4 w-4" /> الخطة المميزة
              </Badge>
            ) : (
              <Badge variant="outline" className="text-sm">الخطة المجانية</Badge>
            )}
            {client.paid && client.paid_until && <span className="text-xs text-muted-foreground">حتى {fmtDate(client.paid_until)}</span>}
          </div>
        </div>
        {client.paid && client.paid_until && new Date(client.paid_until).getTime() - Date.now() < 7 * 86400_000 && (
          <CardContent className="flex flex-wrap items-center gap-3 border-t border-border pt-4 text-sm">
            <span className="flex-1 text-destructive">⏳ اشتراكك ينتهي في {fmtDate(client.paid_until)} — جدّده حتى لا تتوقف التوصيات الخاصة.</span>
            {links.supportHref && (
              <a href={links.supportHref} target="_blank" rel="noopener" className={buttonVariants({ size: "sm" })}>
                <Send className="h-4 w-4" /> طلب التجديد
              </a>
            )}
          </CardContent>
        )}
        {!client.paid && (
          <CardContent className="flex flex-wrap items-center gap-3 border-t border-border pt-4 text-sm">
            <span className="flex-1 text-muted-foreground">التوصيات الخاصة متاحة للخطة المميزة — تواصل مع الفريق برقمك لتفعيلها.</span>
            {links.supportHref && (
              <a href={links.supportHref} target="_blank" rel="noopener" className={buttonVariants({ size: "sm" })}>
                <Send className="h-4 w-4" /> طلب التفعيل
              </a>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>🔔 الإشعارات</CardTitle>
          <CardDescription>اختر ما تريد أن يصلك، ثم فعّل الإشعارات على هذا الجهاز.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <PushButton />
            <InstallHint />
          </div>
          <TopicsPicker initial={client.topics} autosave />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>⭐ قائمتي</CardTitle>
          <CardDescription>الأسواق التي تتابعها — محفوظة على جهازك ومع رقمك.</CardDescription>
        </CardHeader>
        <CardContent>
          <MyWatchlist server={client.watchlist} names={names} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>📈 تنبيهات الأسعار</CardTitle>
          <CardDescription>يصلك إشعار عندما يبلغ السعر المستوى الذي تحدده.</CardDescription>
        </CardHeader>
        <CardContent>
          <MemberAlerts alerts={(alerts ?? []) as MemberAlert[]} markets={markets} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>بياناتي</CardTitle>
          <CardDescription>
            <span dir="ltr">{client.phone}</span> • <span dir="ltr">{client.email}</span> — لتغيير الهاتف أو البريد تواصل مع الفريق.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm fullName={client.full_name} telegram={client.telegram_username ?? ""} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>حساب التداول</CardTitle>
          <CardDescription>افتح حسابك لدى {links.brokerName} عبر رابط الوكالة ثم أرسل رقم حسابك مع رقمك {client.public_id} للفريق.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <a href={links.joinHref} target="_blank" rel="noopener sponsored" className={buttonVariants()}>
            فتح حساب تداول
          </a>
          {links.telegramUrl && (
            <a href={links.telegramUrl} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
              <Send className="h-4 w-4" /> قناة تيليجرام
            </a>
          )}
          <Link href="/signals" className={buttonVariants({ variant: "ghost" })}>
            التوصيات
          </Link>
        </CardContent>
      </Card>

      <form action={logoutDevice} className="text-center">
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <LogOut className="h-4 w-4" /> فصل هذا الجهاز عن رقمي
        </Button>
      </form>
    </div>
  );
}
