import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { QuoteView } from "@/components/quote-view";
import { formatDate, SIGNED_URL_SECONDS } from "@/lib/history";
import { treatmentName } from "@/lib/items";
import { formatMinutes, formatPrice, type Priced } from "@/lib/pricing";
import { createClient, getUserId } from "@/lib/supabase/server";
import { ActualTime, DeleteQuote } from "./quote-actions";

export const metadata: Metadata = { title: "הצעה" };

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div>
      <Link href="/quotes" className="text-sm text-muted-foreground hover:text-foreground">ההצעות שלי</Link>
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
  const breakdown = q.breakdown as Priced | null;
  const treatment = treatmentName((q.corrected as { treatment?: string } | null)?.treatment);

  return (
    <div className="mt-4 space-y-8">
      <div className="flex items-center gap-4">
        {signed?.signedUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={signed.signedUrl} alt="תמונת ההשראה" className="size-24 shrink-0 rounded-xl border object-cover" />
        )}
        <div>
          <h1 className="font-heading text-2xl">{treatment}</h1>
          <p className="mt-1 text-muted-foreground">{formatDate(q.created_at)}</p>
        </div>
      </div>

      {breakdown ? (
        <QuoteView quote={breakdown} />
      ) : (
        // Quotes from before the breakdown was kept: totals only.
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-secondary p-4">
            <dt className="text-sm text-muted-foreground">זמן משוער</dt>
            <dd className="mt-1 font-heading text-2xl">{formatMinutes(q.estimated_minutes!)}</dd>
          </div>
          <div className="rounded-xl bg-secondary p-4">
            <dt className="text-sm text-muted-foreground">מחיר מומלץ</dt>
            <dd className="mt-1 font-heading text-2xl tabular-nums">{formatPrice(Number(q.price))}</dd>
          </div>
        </dl>
      )}

      <ActualTime quoteId={q.id} estimated={q.estimated_minutes!} initial={q.actual_minutes} />
      <DeleteQuote quoteId={q.id} />
    </div>
  );
}
