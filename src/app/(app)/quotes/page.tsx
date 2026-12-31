import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { SIGNED_URL_SECONDS } from "@/lib/history";
import { formatDate } from "@/lib/i18n";
import { getT } from "@/lib/locale";
import { getCurrency } from "@/lib/profile";
import { treatmentName } from "@/lib/items";
import { loadTimeSuggestions } from "@/lib/pace";
import { PaceSuggestion } from "./pace-suggestion";
import { averageDeviation, deviationSummary, formatMinutes, formatPrice, roundUpTo5 } from "@/lib/pricing";
import { createClient, getUserId } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("ההצעות שלי") };
}

export default async function QuotesPage() {
  const { t } = await getT();
  return (
    <div>
      <h1 className="text-center font-heading text-3xl sm:text-4xl">{t("ההצעות שלי")}</h1>
      <Suspense fallback={<p className="mt-6 text-center text-muted-foreground">{t("טוען…")}</p>}>
        <QuoteList />
      </Suspense>
    </div>
  );
}

async function QuoteList() {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  const { locale, t } = await getT();
  const currency = await getCurrency();

  const supabase = await createClient();
  // Only quotes she confirmed and that were calculated.
  const { data: quotes, error } = await supabase
    .from("quotes")
    .select("id, image_path, corrected, estimated_minutes, price, actual_minutes, created_at")
    .not("estimated_minutes", "is", null)
    .not("price", "is", null)
    .order("created_at", { ascending: false });
  if (error) return <p role="alert" className="mt-6 text-destructive">{t("ההצעות לא נטענו. נסי לרענן.")}</p>;

  // Empty: a heading, one line and a button.
  if (!quotes.length) {
    return (
      <div className="mt-10 space-y-4 text-center">
        <h2 className="font-heading text-2xl">{t("עוד אין הצעות")}</h2>
        <p className="text-muted-foreground">{t("הצעה ראשונה, מתמונה אחת")}</p>
        <Link href="/quotes/new" className={cn(buttonVariants(), "mt-4 h-12 w-full")}>{t("הצעה חדשה")}</Link>
      </div>
    );
  }

  const paths = quotes.map((q) => q.image_path).filter((p): p is string => !!p);
  const { data: signed } = paths.length
    ? await supabase.storage.from("inspiration").createSignedUrls(paths, SIGNED_URL_SECONDS)
    : { data: [] };
  const urlByPath = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));

  // Compared with the rounded estimate she gave the client (also for quotes saved before rounding).
  const pace = await loadTimeSuggestions(supabase);
  const avg = averageDeviation(quotes.map((q) => ({ estimated_minutes: roundUpTo5(q.estimated_minutes!), actual_minutes: q.actual_minutes })));

  return (
    <>
      {avg !== null ? (
        <div className="mt-8">
          <hr className="rule-gold" />
          <p className="py-5 text-center font-heading text-xl">{deviationSummary(avg, locale)}</p>
          <hr className="rule-gold" />
          {pace && <PaceSuggestion ratio={pace.ratio} count={pace.count} items={pace.items} dismissKey={pace.key} />}
        </div>
      ) : (
        <p className="mt-2 text-center text-muted-foreground">{t("כל מה ששלחת ללקוחות")}</p>
      )}
      {/* Rows: a small photo, the date (and treatment), then the price and time; a thin line between rows. */}
      <ul className="mt-10 divide-y divide-border border-y border-border">
        {quotes.map((q) => {
          const url = q.image_path ? urlByPath.get(q.image_path) : undefined;
          const treatment = t(treatmentName((q.corrected as { treatment?: string } | null)?.treatment));
          return (
            <li key={q.id}>
              <Link href={`/quotes/${q.id}`} className="flex items-center gap-4 py-4 transition-colors hover:bg-beige focus-visible:bg-beige">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <span className="photo-frame photo-frame-sm size-14 shrink-0"><img src={url} alt="" className="size-full object-cover" /></span>
                ) : (
                  <span className="size-14 shrink-0 bg-beige" />
                )}
                <div className="min-w-0 flex-1">
                  <p>{formatDate(q.created_at, locale)}</p>
                  <p className="text-sm text-muted-foreground">{treatment}</p>
                </div>
                <div className="shrink-0 text-end">
                  <p className="font-heading text-xl tabular-nums">{formatPrice(Number(q.price), locale, currency)}</p>
                  <p className="text-sm text-muted-foreground">{formatMinutes(roundUpTo5(q.estimated_minutes!), locale)}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
