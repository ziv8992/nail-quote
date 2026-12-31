"use client";

import { useLocale } from "@/components/locale-provider";
import { useCurrency } from "@/components/currency-provider";
import { tr, type Locale } from "@/lib/i18n";
import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

/** Keeps a number with its unit ("13 דק'", "13 min") on one line when the large time wraps. */
const keepUnit = (text: string) => text.replace(/ (דק'|min)/, "\u00a0$1");

/** The line's component name (kept in Hebrew in the saved quote) in the chosen language, with the nail count. */
export const lineName = (l: Priced["lines"][number], locale: Locale) => {
  const name = tr(locale, l.name);
  return l.count > 1 ? tr(locale, "{name} ({count} ציפורניים)", { name, count: l.count }) : name;
};

/**
 * Like a salon receipt: the estimated time and the suggested price large in the heading font, between gold rules,
 * then the breakdown as menu rows (name and minutes, a dotted leader, the price).
 */
export function QuoteSummary({ quote }: { quote: Priced }) {
  const locale = useLocale();
  const currency = useCurrency();
  const t = (he: string) => tr(locale, he);
  return (
    <div>
      <hr className="rule-gold" />
      <dl className="grid grid-cols-2 py-4 text-center md:py-5">
        <div className="px-2">
          <dt className="eyebrow">{t("זמן משוער")}</dt>
          <dd className="mt-2 font-heading text-[2rem] leading-tight text-balance sm:text-[2.75rem]">{keepUnit(formatMinutes(quote.totalMinutes, locale))}</dd>
        </div>
        <div className="border-s border-border px-2">
          <dt className="eyebrow">{t("מחיר מומלץ")}</dt>
          <dd className="mt-2 font-heading text-[2rem] leading-tight tabular-nums sm:text-[2.75rem]">{formatPrice(quote.totalPrice, locale, currency)}</dd>
        </div>
      </dl>
      <hr className="rule-gold" />
      <ul className="space-y-2.5 pt-4">
        {quote.lines.map((l) => (
          <li key={l.name}>
            <div className="flex items-baseline gap-3">
              <span>
                {lineName(l, locale)}
                <span className="ms-2 text-xs text-muted-foreground">{formatMinutes(l.minutes, locale)}</span>
              </span>
              <span aria-hidden className="leader" />
              <span className="shrink-0 font-heading text-lg tabular-nums">{formatPrice(l.price, locale, currency)}</span>
            </div>
            {l.averageTime && <p className="mt-0.5 text-xs text-muted-foreground">{t(AVERAGE_TIME_LABEL)}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
