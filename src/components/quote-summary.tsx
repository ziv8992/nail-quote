"use client";

import { useLocale } from "@/components/locale-provider";
import { tr, type Locale } from "@/lib/i18n";
import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

/** Keeps a number with its unit ("13 דק'", "13 min") on one line when the large time wraps. */
const keepUnit = (text: string) => text.replace(/ (דק'|min)/, "\u00a0$1");

/** The line's component name (kept in Hebrew in the saved quote) in the chosen language, with the nail count. */
export const lineName = (l: Priced["lines"][number], locale: Locale) => {
  const name = tr(locale, l.name);
  return l.count > 1 ? tr(locale, "{name} ({count} ציפורניים)", { name, count: l.count }) : name;
};

/** Estimated time and recommended price, large between two gold rules, then the breakdown. */
export function QuoteSummary({ quote }: { quote: Priced }) {
  const locale = useLocale();
  const t = (he: string) => tr(locale, he);
  return (
    <div>
      <hr className="rule-gold" />
      <dl className="grid grid-cols-2 py-4 text-center">
        <div>
          <dt className="eyebrow">{t("זמן משוער")}</dt>
          <dd className="mt-2 px-1 font-heading text-[1.75rem] leading-tight text-balance break-words sm:text-4xl">{keepUnit(formatMinutes(quote.totalMinutes, locale))}</dd>
        </div>
        <div className="border-s border-border">
          <dt className="eyebrow">{t("מחיר מומלץ")}</dt>
          <dd className="mt-2 px-1 font-heading text-[1.75rem] leading-tight tabular-nums break-words sm:text-4xl">{formatPrice(quote.totalPrice, locale)}</dd>
        </div>
      </dl>
      <hr className="rule-gold" />
      <ul className="mt-2 divide-y divide-border">
        {quote.lines.map((l) => (
          <li key={l.name} className="flex items-baseline justify-between gap-4 py-2">
            <div className="min-w-0 flex-1">
              <p>
                {lineName(l, locale)}
                <span className="ms-2 text-sm text-muted-foreground">{formatMinutes(l.minutes, locale)}</span>
              </p>
              {l.averageTime && <p className="text-xs text-muted-foreground">{t(AVERAGE_TIME_LABEL)}</p>}
            </div>
            <p className="shrink-0 tabular-nums">{formatPrice(l.price, locale)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
