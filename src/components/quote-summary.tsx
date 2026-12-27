import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

export const lineName = (l: Priced["lines"][number]) => (l.count > 1 ? `${l.name} (${l.count} ציפורניים)` : l.name);

/** Estimated time and recommended price, large between two gold rules, then the breakdown. */
export function QuoteSummary({ quote }: { quote: Priced }) {
  return (
    <div>
      <hr className="rule-gold" />
      <dl className="grid grid-cols-2 py-7 text-center">
        <div>
          <dt className="eyebrow">זמן משוער</dt>
          <dd className="mt-2 font-heading text-3xl sm:text-4xl">{formatMinutes(quote.totalMinutes)}</dd>
        </div>
        <div className="border-s border-border">
          <dt className="eyebrow">מחיר מומלץ</dt>
          <dd className="mt-2 font-heading text-3xl sm:text-4xl tabular-nums">{formatPrice(quote.totalPrice)}</dd>
        </div>
      </dl>
      <hr className="rule-gold" />
      <ul className="mt-2 divide-y divide-border">
        {quote.lines.map((l) => (
          <li key={l.name} className="flex items-baseline justify-between gap-4 py-4">
            <div>
              <p>{lineName(l)}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {formatMinutes(l.minutes)}
                {l.averageTime && <span className="block text-xs">{AVERAGE_TIME_LABEL}</span>}
              </p>
            </div>
            <p className="shrink-0 tabular-nums">{formatPrice(l.price)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
