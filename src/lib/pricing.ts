// All time and price calculation lives here. Inputs come only from the tech's
// own price list and profile; nothing is estimated by the AI.

export type Unit = "per_set" | "per_nail";

export type PriceItem = {
  name_he: string;
  unit: Unit;
  price: number | null; // null = "by rate"
  minutes: number | null; // null = "time missing"
};

export type QuoteLine = { item: PriceItem; count: number };

/** Price of one unit of the item: her own price, or hourly rate × minutes when empty. */
export function unitPrice(item: PriceItem, hourlyRate: number | null): number | null {
  if (item.price != null) return item.price;
  if (hourlyRate == null || item.minutes == null) return null;
  return Math.round((hourlyRate * item.minutes) / 60);
}

export type QuoteResult =
  | { ok: false; missingTime: string[]; missingRate: boolean }
  | {
      ok: true;
      lines: { name: string; count: number; minutes: number; price: number }[];
      totalMinutes: number;
      totalPrice: number;
      recommendedPrice: number; // never below the floor price
    };

export function calculateQuote(
  lines: QuoteLine[],
  hourlyRate: number | null,
  minPrice: number | null,
): QuoteResult {
  const missingTime = lines.filter((l) => l.item.minutes == null).map((l) => l.item.name_he);
  const missingRate = lines.some((l) => unitPrice(l.item, hourlyRate) == null && l.item.minutes != null);
  if (missingTime.length || missingRate) return { ok: false, missingTime, missingRate };

  const out = lines.map(({ item, count }) => ({
    name: item.name_he,
    count,
    minutes: item.minutes! * count,
    price: unitPrice(item, hourlyRate)! * count,
  }));
  const totalMinutes = out.reduce((s, l) => s + l.minutes, 0);
  const totalPrice = out.reduce((s, l) => s + l.price, 0);

  return {
    ok: true,
    lines: out,
    totalMinutes,
    totalPrice,
    recommendedPrice: Math.max(totalPrice, minPrice ?? 0),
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
