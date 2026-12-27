// All time and price calculation lives here. Inputs come only from the tech's own
// price list: her minutes and her price for each component. Nothing is estimated by the AI.

export type Unit = "per_set" | "per_nail";

export type PriceItem = {
  name_he: string;
  unit: Unit;
  price: number | null; // null = "missing price"
  minutes: number | null; // null = "missing time"
  not_offered?: boolean; // "לא עושה": never shown in quotes, never counted as missing
};

export type QuoteLine = { item: PriceItem; count: number };

/** True when an offered component still needs her time or price. */
export function isMissing(item: PriceItem): { time: boolean; price: boolean } {
  if (item.not_offered) return { time: false, price: false };
  return { time: item.minutes == null, price: item.price == null };
}

export type QuoteResult =
  | { ok: false; missingTime: string[]; missingPrice: string[] }
  | {
      ok: true;
      lines: { name: string; count: number; minutes: number; price: number }[];
      totalMinutes: number;
      totalPrice: number;
    };

/** Refuses to calculate while any identified, offered component lacks a time or a price. */
export function calculateQuote(lines: QuoteLine[]): QuoteResult {
  const offered = lines.filter((l) => !l.item.not_offered);
  const missingTime = offered.filter((l) => l.item.minutes == null).map((l) => l.item.name_he);
  const missingPrice = offered.filter((l) => l.item.price == null).map((l) => l.item.name_he);
  if (missingTime.length || missingPrice.length) return { ok: false, missingTime, missingPrice };

  const out = offered.map(({ item, count }) => ({
    name: item.name_he,
    count,
    minutes: item.minutes! * count,
    price: item.price! * count,
  }));

  return {
    ok: true,
    lines: out,
    totalMinutes: out.reduce((s, l) => s + l.minutes, 0),
    totalPrice: out.reduce((s, l) => s + l.price, 0),
  };
}

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} דק'`;
  const hours = h === 1 ? "שעה" : h === 2 ? "שעתיים" : `${h} שעות`;
  return m ? `${hours} ו-${m} דק'` : hours;
}

export function formatPrice(n: number): string {
  return `${n.toLocaleString("he-IL")} ₪`;
}
