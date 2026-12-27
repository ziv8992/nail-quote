import Link from "next/link";
import { cn } from "cn";
import { HeroVideo } from "@/components/hero-video";
import { Logo } from "@/components/logo";
import { QuoteSummary } from "@/components/quote-summary";
import { SampleNailsImage } from "@/components/sample-nails-image";
import { buttonVariants } from "@/components/ui/button";
import { averageMinutes, calculateQuote, type QuoteLine } from "@/lib/pricing";

// Example only, labeled "דוגמה" on the page. The tech's own minutes and prices are illustrative.
// The stone has no time of her own, so it shows the fallback: the default_times average
// (3–20 min → 12), marked as such, exactly as a real quote would.
const SAMPLE_LINES: QuoteLine[] = [
  { item: { name_he: "בנייה – ארוך", unit: "per_set", price: 250, minutes: 90 }, count: 1 },
  { item: { name_he: "כרום", unit: "per_set", price: 50, minutes: 20 }, count: 1 },
  {
    item: { name_he: "אבן לציפורן", unit: "per_nail", price: 10, minutes: null, default_minutes: averageMinutes(3, 20) },
    count: 2,
  },
];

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
    </div>
  );
}

export default function Home() {
  const sample = calculateQuote(SAMPLE_LINES);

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

      {sample.ok && (
        <section aria-labelledby="sample-title" className="mx-auto max-w-2xl px-5 py-20">
          <p className="eyebrow text-center">דוגמה</p>
          <h2 id="sample-title" className="mt-2 text-center font-heading text-3xl">הצעת מחיר לדוגמה</h2>
          <p className="mt-1 text-center text-sm text-muted-foreground">המספרים להמחשה בלבד</p>
          <figure className="mx-auto mt-10 max-w-xs">
            <span className="photo-frame aspect-square">
              <SampleNailsImage className="size-full" />
            </span>
            <figcaption className="mt-2 text-center text-xs text-muted-foreground">תמונת השראה לדוגמה</figcaption>
          </figure>
          <div className="mt-10">
            <QuoteSummary quote={sample} />
          </div>
        </section>
      )}
    </main>
  );
}
