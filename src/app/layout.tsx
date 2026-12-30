import type { Metadata } from "next";
import { Bellefair, Heebo } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Suspense } from "react";
import { LocaleProvider } from "@/components/locale-provider";
import { dirOf, tr } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import "./globals.css";

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  weight: ["200", "300", "400"],
});

const bellefair = Bellefair({
  variable: "--font-bellefair",
  subsets: ["hebrew", "latin"],
  weight: "400",
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: { default: "SETTER · The Nail Protocol", template: "%s · SETTER" },
    description: tr(locale, "תזמון ותמחור לכל סט. מעלים תמונת השראה, מקבלים זמן משוער ומחיר מומלץ לפי המחירון שלך."),
  };
}

/** The chosen language (cookie) for everything under it: lang and direction, and the client translator. */
async function LocaleRoot({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <LocaleProvider locale={locale}>
      <div lang={locale} dir={dirOf(locale)} className="flex min-h-full flex-1 flex-col">
        {children}
      </div>
    </LocaleProvider>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} ${bellefair.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* The language comes from a cookie, read at request time. */}
        <Suspense fallback={null}>
          <LocaleRoot>{children}</LocaleRoot>
        </Suspense>
        {/* Page views only (Vercel Web Analytics, no cookies, no custom events). */}
        <Analytics />
      </body>
    </html>
  );
}
