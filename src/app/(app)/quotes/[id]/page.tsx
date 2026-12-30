import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { QuoteView } from "@/components/quote-view";
import { formatDate, SIGNED_URL_SECONDS } from "@/lib/history";
import { treatmentName } from "@/lib/items";
import { formatMinutes, formatPrice, roundUpTo5, type Priced } from "@/lib/pricing";
import { createClient, getUserId } from "@/lib/supabase/server";
import { ActualTime, DeleteQuote } from "./quote-actions";

export const metadata: Metadata = { title: "הצעה" };

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div>
      <Link href="/quotes" className="link-gold text-sm text-muted-foreground">ההצעות שלי</Link>
      <Suspense fallback={<p className="mt-6 text-muted-foreground">טוען…</p>}>
        {params.then(({ id }) => <QuoteDetail id={id} />)}
      </Suspense>
    </div>
  );
}

async function QuoteDetail({ id }: { id: string }) {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  if (!/^\d+$/.test(id)) notFound();

  const supabase = await createClient();
  // RLS: another tech's quote is simply not found.
  const { data: q } = await supabase
    .from("quotes")
    .select("id, image_path, corrected, estimated_minutes, price, actual_minutes, breakdown, created_at")
    .eq("id", Number(id))
    .not("estimated_minutes", "is", null)
    .not("price", "is", null)
    .maybeSingle();
  if (!q) notFound();

  const { data: signed } = q.image_path
    ? await supabase.storage.from("inspiration").createSignedUrl(q.image_path, SIGNED_URL_SECONDS)
    : { data: null };
  // Totals rounded up to 5 minutes, also for quotes saved before rounding (rounding twice changes nothing).
  const estimated = roundUpTo5(q.estimated_minutes!);
  const saved = q.breakdown as Priced | null;
  const breakdown = saved ? { ...saved, totalMinutes: roundUpTo5(saved.totalMinutes) } : null;
  const treatment = treatmentName((q.corrected as { treatment?: string } | null)?.treatment);

  return (
    <div className="mt-4 space-y-12">
      {breakdown ? (
        <QuoteView quote={breakdown} imageUrl={signed?.signedUrl} title={treatment} subtitle={formatDate(q.created_at)}>
          <ActualTime quoteId={q.id} estimated={estimated} initial={q.actual_minutes} />
          <DeleteQuote quoteId={q.id} />
        </QuoteView>
      ) : (
        // Quotes from before the breakdown was kept: totals only.
        <>
        <div className="text-center">
          <h1 className="font-heading text-3xl">{treatment}</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">{formatDate(q.created_at)}</p>
          <hr className="rule-gold" />
          <dl className="grid grid-cols-2 py-7">
            <div>
              <dt className="eyebrow">זמן משוער</dt>
              <dd className="mt-2 font-heading text-3xl">{formatMinutes(estimated)}</dd>
            </div>
            <div className="border-s border-border">
              <dt className="eyebrow">מחיר מומלץ</dt>
              <dd className="mt-2 font-heading text-3xl tabular-nums">{formatPrice(Number(q.price))}</dd>
            </div>
          </dl>
          <hr className="rule-gold" />
        </div>
        <ActualTime quoteId={q.id} estimated={estimated} initial={q.actual_minutes} />
        <DeleteQuote quoteId={q.id} />
        </>
      )}
    </div>
  );
}
