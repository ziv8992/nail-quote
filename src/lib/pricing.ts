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
  default_minutes?: number | null; // average from default_times (fallback only, never shown in her price list)
};

export type QuoteLine = { item: PriceItem; count: number };

export const AVERAGE_TIME_LABEL = "אומדן ממוצע, לא הזמן שלך";

/** For the price list page: an offered component missing her own time or price. */
export function isMissing(item: PriceItem): { time: boolean; price: boolean } {
  if (item.not_offered) return { time: false, price: false };
  return { time: item.minutes == null, price: item.price == null };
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
