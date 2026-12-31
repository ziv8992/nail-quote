// All time and price calculation lives here. Nothing is estimated by the AI.
// Time: the tech's own minutes first. If she has none, the average from default_times is used as a
//       fallback and the result marks it. If neither exists, she is asked to enter it.
// Price: only her own price. No fallback: a missing price stops the calculation.

import { tr, type Locale } from "@/lib/i18n";
import { INCLUDED_IN_BASE, STANDALONE } from "@/lib/items";

export type Unit = "per_set" | "per_nail";

export type PriceItem = {
  name_he: string;
  unit: Unit;
  price: number | null; // her price; null = "missing price"
  minutes: number | null; // her time; null = "missing time"
  not_offered?: boolean; // "לא עושה": never shown in quotes, never counted as missing
  minutes_unknown?: boolean; // "לא יודעת": she leaves her time empty on purpose; the average is used, not "missing time"
  default_minutes?: number | null; // average from default_times (fallback only, never shown in her price list)
};

export type QuoteLine = { item: PriceItem; count: number };

export const AVERAGE_TIME_LABEL = "אומדן ממוצע, לא הזמן שלך";

/**
 * For the price list page: an offered component missing her own time or price.
 * A standalone service ("הסרה בלבד") and what the base already includes are optional, never missing.
 */
export function isMissing(item: PriceItem & { item_key?: string }): { time: boolean; price: boolean } {
  if (item.not_offered) return { time: false, price: false };
  if (item.item_key && (STANDALONE.includes(item.item_key) || INCLUDED_IN_BASE.includes(item.item_key))) {
    return { time: false, price: false };
  }
  return { time: item.minutes == null && !item.minutes_unknown, price: item.price == null };
}

/** Average minutes from default_times, rounded to whole minutes; null when the table has none. */
export function averageMinutes(min: number | null, max: number | null): number | null {
  if (min == null || max == null) return null;
  return Math.round((min + max) / 2);
}

export type QuoteResult =
  | { ok: false; missingTime: string[]; missingPrice: string[] }
  | {
      ok: true;
      lines: {
        name: string;
        count: number;
        minutes: number;
        price: number;
        averageTime: boolean; // true = fallback average, shown with AVERAGE_TIME_LABEL
      }[];
      totalMinutes: number;
      totalPrice: number;
      usesAverageTime: boolean;
    };

export type Priced = Extract<QuoteResult, { ok: true }>;

/** Refuses to calculate while an identified, offered component has no time at all or no price. */
export function calculateQuote(lines: QuoteLine[]): QuoteResult {
  const offered = lines.filter((l) => !l.item.not_offered);
  const timeOf = (i: PriceItem) => i.minutes ?? i.default_minutes ?? null;

  const missingTime = offered.filter((l) => timeOf(l.item) == null).map((l) => l.item.name_he);
  const missingPrice = offered.filter((l) => l.item.price == null).map((l) => l.item.name_he);
  if (missingTime.length || missingPrice.length) return { ok: false, missingTime, missingPrice };

  const out = offered.map(({ item, count }) => ({
    name: item.name_he,
    count,
    minutes: timeOf(item)! * count,
    price: item.price! * count,
    averageTime: item.minutes == null,
  }));

  return {
    ok: true,
    lines: out,
    // The total is always rounded up to the next 5 minutes; the lines keep their exact minutes.
    totalMinutes: roundUpTo5(out.reduce((s, l) => s + l.minutes, 0)),
    totalPrice: out.reduce((s, l) => s + l.price, 0),
    usesAverageTime: out.some((l) => l.averageTime),
  };
}

/** One finished treatment: "לקח 15 דק' יותר מהמשוער". */
export function actualVsEstimate(actual: number, estimated: number, locale: Locale = "he"): string {
  const diff = actual - estimated;
  if (diff === 0) return tr(locale, "לקח כמו הזמן המשוער");
  const time = formatMinutes(Math.abs(diff), locale);
  return tr(locale, diff > 0 ? "לקח {time} יותר מהמשוער" : "לקח {time} פחות מהמשוער", { time });
}

/** Minimum finished treatments (with actual time) before the history shows an average. */
export const MIN_FOR_AVERAGE = 3;

/**
 * Average minutes she finishes after (+) or before (-) the estimate, rounded; the "time accuracy" KPI.
 * Null until there are MIN_FOR_AVERAGE quotes with an actual time.
 */
export function averageDeviation(quotes: { estimated_minutes: number; actual_minutes: number | null }[]): number | null {
  const done = quotes.filter((q) => q.actual_minutes != null);
  if (done.length < MIN_FOR_AVERAGE) return null;
  return Math.round(done.reduce((s, q) => s + (q.actual_minutes! - q.estimated_minutes), 0) / done.length);
}

export function deviationSummary(avg: number, locale: Locale = "he"): string {
  if (avg === 0) return tr(locale, "בממוצע את מסיימת בזמן המשוער");
  const time = formatMinutes(Math.abs(avg), locale);
  return tr(locale, avg > 0 ? "בממוצע את מסיימת {time} אחרי ההערכה" : "בממוצע את מסיימת {time} לפני ההערכה", { time });
}

/**
 * Her pace against her price list: total actual minutes ÷ total estimated (rounded) minutes, over every quote
 * with an actual time. 1.2 = 20% slower than the price list. Null until there are MIN_FOR_AVERAGE such quotes.
 */
export function paceRatio(quotes: { estimated_minutes: number; actual_minutes: number | null }[]): { ratio: number; count: number } | null {
  const done = quotes.filter((q) => q.actual_minutes != null && q.estimated_minutes > 0);
  if (done.length < MIN_FOR_AVERAGE) return null;
  const actual = done.reduce((s, q) => s + q.actual_minutes!, 0);
  const estimated = done.reduce((s, q) => s + roundUpTo5(q.estimated_minutes), 0);
  return { ratio: actual / estimated, count: done.length };
}

/** Smallest change (minutes) worth suggesting for one price-list row. */
export const MIN_TIME_CHANGE = 5;

export type TimeSuggestion = { id: number; name: string; current: number; suggested: number };

/**
 * A suggestion only, never applied without her approval: for each component that appears in the breakdown of
 * the quotes with an actual time and has her own minutes in the price list, current × pace ratio, rounded to
 * the nearest 5. Listed only when it changes by MIN_TIME_CHANGE minutes or more.
 * A component whose time in her latest timed quote differs from the price list is skipped: she changed it since
 * (for example by accepting this suggestion), so the old quotes no longer say anything about the new time.
 */
export function timeSuggestions(
  quotes: { estimated_minutes: number; actual_minutes: number | null; breakdown: unknown }[], // newest first
  priceList: { id: number; name_he: string; minutes: number | null; not_offered: boolean | null }[],
): { ratio: number; count: number; items: TimeSuggestion[] } | null {
  const done = quotes.filter((q) => q.actual_minutes != null);
  const pace = paceRatio(done);
  if (!pace) return null;
  // Per-unit minutes each component had in the latest timed quote that used it (quotes come newest first).
  const lastUsed = new Map<string, number>();
  for (const q of done) {
    for (const l of (q.breakdown as Priced | null)?.lines ?? []) {
      if (!lastUsed.has(l.name) && l.count > 0) lastUsed.set(l.name, l.averageTime ? NaN : l.minutes / l.count);
    }
  }
  const items = priceList
    .filter((r) => r.minutes != null && !r.not_offered && lastUsed.get(r.name_he) === r.minutes)
    .map((r) => ({ id: r.id, name: r.name_he, current: r.minutes!, suggested: Math.max(5, Math.round((r.minutes! * pace.ratio) / 5) * 5) }))
    .filter((s) => Math.abs(s.suggested - s.current) >= MIN_TIME_CHANGE);
  return { ...pace, items };
}

/** "לפי 4 התורים האחרונים את עובדת בערך 15% לאט יותר מהמחירון". */
export function paceSummary(ratio: number, count: number, locale: Locale = "he"): string {
  const percent = Math.round(Math.abs(ratio - 1) * 100);
  return tr(locale, ratio > 1 ? "לפי {count} התורים האחרונים את עובדת בערך {percent}% לאט יותר מהמחירון" : "לפי {count} התורים האחרונים את עובדת בערך {percent}% מהר יותר מהמחירון", { count, percent });
}

/**
 * The estimated total, rounded up to the next 5 minutes (71 → 75, 47 → 50, 80 stays 80). Used for the total
 * on the quote screen, in the client message, the calendar link and history. Safe to apply twice, so
 * history also rounds quotes saved before rounding existed.
 */
export function roundUpTo5(minutes: number): number {
  return Math.ceil(minutes / 5) * 5;
}

/** Hebrew: "שעה ו-11 דק'". English: "1 hr 11 min". */
export function formatMinutes(total: number, locale: Locale = "he"): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (locale === "en") return [h ? `${h} hr` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
  if (!h) return m === 1 ? "דקה" : `${m} דק'`;
  const hours = h === 1 ? "שעה" : h === 2 ? "שעתיים" : `${h} שעות`;
  if (!m) return hours;
  return m === 1 ? `${hours} ודקה` : `${hours} ו-${m} דק'`;
}

/** The tech's own currency (profiles.currency, migration 0010). Only the symbol: prices are never converted. */
export const CURRENCIES = ["ILS", "USD", "EUR", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const toCurrency = (v: unknown): Currency => (CURRENCIES.includes(v as Currency) ? (v as Currency) : "ILS");

function priceFormat(locale: Locale, currency: Currency) {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "he-IL", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/** Hebrew: "160 ₪". English: "₪160". In the tech's own currency. */
export function formatPrice(n: number, locale: Locale = "he", currency: Currency = "ILS"): string {
  return priceFormat(locale, currency).format(n);
}

/** "₪", "$", "€" or "£", for column headings. */
export function currencySymbol(currency: Currency, locale: Locale = "he"): string {
  return priceFormat(locale, currency).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
}

/**
 * Detail level of a set, for the wording of the client message. Calculated in code only.
 * Design time = the exact sum of the lines minus the base treatment (always the first line of a quote).
 * The rounded total is not used, so rounding never moves a classic set to "designed". Change the limits here only.
 */
export const DETAIL_LIMITS = { classicMax: 15, designedMax: 45 } as const;
export type DetailLevel = "classic" | "designed" | "artistic";

export function detailLevel(q: Priced): DetailLevel {
  const design = q.lines.slice(1).reduce((s, l) => s + l.minutes, 0);
  if (design <= DETAIL_LIMITS.classicMax) return "classic";
  if (design <= DETAIL_LIMITS.designedMax) return "designed";
  return "artistic";
}
