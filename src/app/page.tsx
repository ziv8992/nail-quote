import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { SampleNailsImage } from "@/components/sample-nails-image";
import {
  AVERAGE_TIME_LABEL,
  averageMinutes,
  calculateQuote,
  formatMinutes,
  formatPrice,
  type QuoteLine,
} from "@/lib/pricing";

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

export default function Home() {
  const sample = calculateQuote(SAMPLE_LINES);

  return (
    <div className="space-y-12">
      <section className="pt-4">
        <h1 className="font-heading text-[2.5rem] leading-[1.1] sm:text-5xl text-balance">
          מהתמונה ששלחה הלקוחה להצעת מחיר מוכנה
        </h1>
        <p className="mt-4 text-lg text-muted-foreground max-w-prose">
          מעלים תמונת השראה, מאשרים מה זוהה בעיצוב, ומקבלים זמן משוער ומחיר מומלץ לפי המחירון שלך.
        </p>
        <div className="mt-6 flex items-center gap-4">
          <Link href="/signup" className={cn(buttonVariants(), "h-11 px-6 text-base")}>
            להרשמה
          </Link>
          <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground">
            כבר רשומה? התחברות
          </Link>
        </div>
      </section>

      {sample.ok && (
        <section aria-labelledby="sample-title">
          <div className="relative rounded-2xl border-2 border-dashed border-primary/40 bg-card p-5 sm:p-6">
            <span className="absolute -top-3.5 start-5 rounded-full bg-primary px-3 py-0.5 text-sm font-medium text-primary-foreground">
              דוגמה
            </span>
            <h2 id="sample-title" className="font-heading text-2xl">
              הצעת מחיר לדוגמה
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              כך תיראה הצעה. המספרים כאן לדוגמה בלבד, אצלך החישוב לפי המחירון שלך.
            </p>

            <div className="mt-5 grid gap-5 sm:grid-cols-[180px_1fr]">
              <figure>
                <SampleNailsImage className="w-full aspect-[16/9] sm:aspect-square rounded-xl" />
                <figcaption className="mt-1.5 text-xs text-muted-foreground">תמונת השראה לדוגמה</figcaption>
              </figure>

              <div>
                <table className="w-full text-sm">
                  <caption className="sr-only">פירוט ההצעה לדוגמה</caption>
                  <thead className="text-muted-foreground">
                    <tr className="border-b">
                      <th className="text-start font-normal pb-2">רכיב</th>
                      <th className="text-start font-normal pb-2">זמן</th>
                      <th className="text-end font-normal pb-2">מחיר</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sample.lines.map((l) => (
                      <tr key={l.name} className="border-b border-border/60">
                        <td className="py-2">
                          {l.name}
                          {l.count > 1 && <span className="text-muted-foreground"> × {l.count}</span>}
                        </td>
                        <td className="py-2 tabular-nums">
                          {formatMinutes(l.minutes)}
                          {l.averageTime && (
                            <span className="block text-xs text-warning">{AVERAGE_TIME_LABEL}</span>
                          )}
                        </td>
                        <td className="py-2 text-end tabular-nums">{formatPrice(l.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <dl className="mt-4 space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">זמן משוער</dt>
                    <dd className="font-medium tabular-nums">{formatMinutes(sample.totalMinutes)}</dd>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <dt className="text-muted-foreground">מחיר מומלץ</dt>
                    <dd className="font-heading text-3xl text-primary tabular-nums">
                      {formatPrice(sample.totalPrice)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
