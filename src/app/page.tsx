import Link from "next/link";
import { cn } from "cn";
import { HeroVideo } from "@/components/hero-video";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

/** One quiet line under the buttons: a real example photo, framed, and the example quote, labeled "דוגמה". */
function SampleLine() {
  return (
    <p className="mt-8 flex items-center justify-center gap-3 text-start text-xs text-muted-foreground">
      <span className="photo-frame photo-frame-sm h-12 w-10 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/example-nails.jpg" alt="ציפורניים לדוגמה" className="size-full object-cover" />
      </span>
      <span>
        <span className="eyebrow me-1">דוגמה:</span>
        {"לק ג'ל + ציור פשוט · זמן משוער שעה ורבע · 160 ₪"}
      </span>
    </p>
  );
}

function HeroText() {
  return (
    <div className="mx-auto max-w-sm text-center">
      <h1 className="font-heading text-[2.25rem] leading-tight sm:text-5xl">תזמון ותמחור לכל סט.</h1>
      <p className="mt-3 text-muted-foreground">מעלים תמונת השראה. מקבלים זמן ומחיר.</p>
      <Link href="/signup" className={cn(buttonVariants(), "mt-8 h-12 w-full")}>
        הרשמה
      </Link>
      <Link href="/login" className="link-gold mt-5 inline-block text-sm">
        כניסה
      </Link>
      <SampleLine />
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex-1">
      {/* Phones: full-screen video, logo on top, white fade with the text at the bottom.
          Desktop: split screen, video on one half, text on the other. */}
      <section className="relative h-[100svh] min-h-[600px] lg:grid lg:grid-cols-2">
        <HeroVideo className="absolute inset-0 lg:relative lg:h-full" />

        <div className="hero-top absolute inset-x-0 top-0 flex justify-center pt-8 pb-16 lg:hidden">
          <Logo />
        </div>
        <div className="hero-fade absolute inset-x-0 bottom-0 px-6 pt-40 pb-10 lg:hidden">
          <HeroText />
        </div>

        <div className="hidden h-full flex-col items-center justify-center gap-16 px-10 lg:flex">
          <Logo size="lg" />
          <HeroText />
        </div>
      </section>

    </main>
  );
}
