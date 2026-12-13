import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** بوابة الفريق: صفحات الدخول مستقلة عن واجهة الموقع (بدون رأس وتذييل وشريط سفلي) */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <div className="mb-6 flex items-center gap-2 text-lg font-bold">
        <Image src="/icon-192.png" alt="" width={36} height={36} className="rounded-lg" priority unoptimized />
        <span>لوحة تحكم QFX</span>
      </div>
      <main className="w-full max-w-2xl">{children}</main>
    </div>
  );
}
