import Link from "next/link";
import { cn } from "cn";
import { HeroVideo } from "@/components/hero-video";
import { LanguageSwitch } from "@/components/language-switch";
import { getT } from "@/lib/locale";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

async function HeroText() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-sm text-center">
      <h1 className="font-heading text-[2.25rem] leading-tight sm:text-5xl">{t("תזמון ותמחור לכל סט.")}</h1>
      <p className="mt-3 text-muted-foreground">{t("מעלים תמונת השראה. מקבלים זמן ומחיר.")}</p>
      <Link href="/signup" className={cn(buttonVariants(), "mt-8 h-12 w-full")}>
        {t("הרשמה")}
      </Link>
      <Link href="/login" className="link-gold mt-5 inline-block text-sm">
        {t("כניסה")}
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex-1">
      {/* Full-screen video at every size, logo on top, white fade with the text at the bottom. */}
      <section className="relative h-[100svh] min-h-[600px]">
        <HeroVideo className="absolute inset-0" />

        <div className="hero-top absolute inset-x-0 top-0 flex justify-center pt-6 pb-20">
          <Logo size="lg" />
        </div>
        <LanguageSwitch className="absolute top-3 end-3" />
        <div className="hero-fade absolute inset-x-0 bottom-0 px-6 pt-40 pb-10 lg:pb-16">
          <HeroText />
        </div>
      </section>

    </main>
  );
}
