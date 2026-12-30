import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { formatDate, SIGNED_URL_SECONDS } from "@/lib/history";
import { treatmentName } from "@/lib/items";
import { averageDeviation, deviationSummary, formatMinutes, formatPrice, roundUpTo5 } from "@/lib/pricing";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "ההצעות שלי" };

export default function QuotesPage() {
  return (
    <div>
      <h1 className="text-center font-heading text-4xl">ההצעות שלי</h1>
      <Suspense fallback={<p className="mt-6 text-center text-muted-foreground">טוען…</p>}>
        <QuoteList />
      </Suspense>
    </div>
  );
}

async function QuoteList() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  // Only quotes she confirmed and that were calculated.
  const { data: quotes, error } = await supabase
    .from("quotes")
    .select("id, image_path, corrected, estimated_minutes, price, actual_minutes, created_at")
    .not("estimated_minutes", "is", null)
    .not("price", "is", null)
    .order("created_at", { ascending: false });
  if (error) return <p role="alert" className="mt-6 text-destructive">ההצעות לא נטענו. נסי לרענן.</p>;

  if (!quotes.length) {
    return (
      <div className="mt-8 space-y-4 text-center">
        <p className="text-muted-foreground">עוד אין הצעות</p>
        <Link href="/quotes/new" className="link-gold">הצעה חדשה</Link>
      </div>
    );
  }

  const paths = quotes.map((q) => q.image_path).filter((p): p is string => !!p);
  const { data: signed } = paths.length
    ? await supabase.storage.from("inspiration").createSignedUrls(paths, SIGNED_URL_SECONDS)
    : { data: [] };
  const urlByPath = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));

  // Compared with the rounded estimate she gave the client (also for quotes saved before rounding).
  const avg = averageDeviation(quotes.map((q) => ({ estimated_minutes: roundUpTo5(q.estimated_minutes!), actual_minutes: q.actual_minutes })));

  return (
    <>
      {avg !== null ? (
        <div className="mt-8">
          <hr className="rule-gold" />
          <p className="py-5 text-center font-heading text-xl">{deviationSummary(avg)}</p>
          <hr className="rule-gold" />
        </div>
      ) : (
        <p className="mt-2 text-center text-muted-foreground">כל מה ששלחת ללקוחות</p>
      )}
      <ul className="mt-10 divide-y divide-border">
        {quotes.map((q) => {
          const url = q.image_path ? urlByPath.get(q.image_path) : undefined;
          const treatment = treatmentName((q.corrected as { treatment?: string } | null)?.treatment);
          return (
            <li key={q.id}>
              <Link href={`/quotes/${q.id}`} className="flex items-center gap-4 py-5 transition-colors hover:bg-beige focus-visible:bg-beige">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <span className="photo-frame photo-frame-sm size-16 shrink-0"><img src={url} alt="" className="size-full object-cover" /></span>
                ) : (
                  <span className="size-16 shrink-0 bg-beige" />
                )}
                <div className="min-w-0 flex-1">
                  <p>{treatment}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(q.created_at)}</p>
                </div>
                <div className="shrink-0 text-end">
                  <p className="font-heading text-xl tabular-nums">{formatPrice(Number(q.price))}</p>
                  <p className="text-sm text-muted-foreground">{formatMinutes(roundUpTo5(q.estimated_minutes!))}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
