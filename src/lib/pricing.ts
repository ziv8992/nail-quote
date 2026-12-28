// All time and price calculation lives here. Nothing is estimated by the AI.
// Time: the tech's own minutes first. If she has none, the average from default_times is used as a
//       fallback and the result marks it. If neither exists, she is asked to enter it.
// Price: only her own price. No fallback: a missing price stops the calculation.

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

/** For the price list page: an offered component missing her own time or price. */
export function isMissing(item: PriceItem): { time: boolean; price: boolean } {
  if (item.not_offered) return { time: false, price: false };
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
    totalMinutes: out.reduce((s, l) => s + l.minutes, 0),
    totalPrice: out.reduce((s, l) => s + l.price, 0),
    usesAverageTime: out.some((l) => l.averageTime),
  };
}

/** One finished treatment: "לקח 15 דק' יותר מהמשוער". */
export function actualVsEstimate(actual: number, estimated: number): string {
  const diff = actual - estimated;
  if (diff === 0) return "לקח כמו הזמן המשוער";
  return `לקח ${formatMinutes(Math.abs(diff))} ${diff > 0 ? "יותר" : "פחות"} מהמשוער`;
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

export function deviationSummary(avg: number): string {
  if (avg === 0) return "בממוצע את מסיימת בזמן המשוער";
  return `בממוצע את מסיימת ${formatMinutes(Math.abs(avg))} ${avg > 0 ? "אחרי" : "לפני"} ההערכה`;
}

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return m === 1 ? "דקה" : `${m} דק'`;
  const hours = h === 1 ? "שעה" : h === 2 ? "שעתיים" : `${h} שעות`;
  if (!m) return hours;
  return m === 1 ? `${hours} ודקה` : `${hours} ו-${m} דק'`;
}

export function formatPrice(n: number): string {
  return `${n.toLocaleString("he-IL")} ₪`;
}

/**
 * Detail level of a set, for the wording of the client message. Calculated in code only.
 * Design time = total estimated minutes minus the base treatment (gel polish / fill / build), which is
 * always the first line of a quote. Change the limits here only.
 */
export const DETAIL_LIMITS = { classicMax: 15, designedMax: 45 } as const;
export type DetailLevel = "classic" | "designed" | "artistic";

export function detailLevel(q: Priced): DetailLevel {
  const design = q.totalMinutes - (q.lines[0]?.minutes ?? 0);
  if (design <= DETAIL_LIMITS.classicMax) return "classic";
  if (design <= DETAIL_LIMITS.designedMax) return "designed";
  return "artistic";
}
