import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

/** Keeps a number with its unit ("13 דק'") on one line when the large time wraps. */
const keepUnit = (text: string) => text.replace(/ (דק')/, "\u00a0$1");

export const lineName = (l: Priced["lines"][number]) => (l.count > 1 ? `${l.name} (${l.count} ציפורניים)` : l.name);

/** Estimated time and recommended price, large between two gold rules, then the breakdown. */
export function QuoteSummary({ quote }: { quote: Priced }) {
  return (
    <div>
      <hr className="rule-gold" />
      <dl className="grid grid-cols-2 py-4 text-center">
        <div>
          <dt className="eyebrow">זמן משוער</dt>
          <dd className="mt-2 px-1 font-heading text-[1.75rem] leading-tight text-balance break-words sm:text-4xl">{keepUnit(formatMinutes(quote.totalMinutes))}</dd>
        </div>
        <div className="border-s border-border">
          <dt className="eyebrow">מחיר מומלץ</dt>
          <dd className="mt-2 px-1 font-heading text-[1.75rem] leading-tight tabular-nums break-words sm:text-4xl">{formatPrice(quote.totalPrice)}</dd>
        </div>
      </dl>
      <hr className="rule-gold" />
      <ul className="mt-2 divide-y divide-border">
        {quote.lines.map((l) => (
          <li key={l.name} className="flex items-baseline justify-between gap-4 py-2">
            <div className="min-w-0 flex-1">
              <p>
                {lineName(l)}
                <span className="ms-2 text-sm text-muted-foreground">{formatMinutes(l.minutes)}</span>
              </p>
              {l.averageTime && <p className="text-xs text-muted-foreground">{AVERAGE_TIME_LABEL}</p>}
            </div>
            <p className="shrink-0 tabular-nums">{formatPrice(l.price)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
