import type { Metadata } from "next";
import { Bellefair, Heebo } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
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

export const metadata: Metadata = {
  title: { default: "SETTER · The Nail Protocol", template: "%s · SETTER" },
  description: "תזמון ותמחור לכל סט. מעלים תמונת השראה, מקבלים זמן משוער ומחיר מומלץ לפי המחירון שלך.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} ${bellefair.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        {/* Page views only (Vercel Web Analytics, no cookies, no custom events). */}
        <Analytics />
      </body>
    </html>
  );
}
