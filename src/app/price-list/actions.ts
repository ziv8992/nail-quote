"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";

export type SaveState = { ok?: boolean; error?: string } | undefined;

/** "" → null; otherwise a non-negative number, or NaN when invalid. */
function parseNumber(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export async function savePriceList(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const userId = await getUserId();
  if (!userId) return { error: "צריך להתחבר מחדש." };

  const hourlyRate = parseNumber(formData.get("hourly_rate"));
  const minPrice = parseNumber(formData.get("min_price"));
  if (Number.isNaN(hourlyRate) || Number.isNaN(minPrice)) {
    return { error: "התעריף ומחיר הרצפה צריכים להיות מספרים חיוביים." };
  }

  const ids = formData.getAll("id").map(String);
  const rows = [];
  for (const id of ids) {
    const price = parseNumber(formData.get(`price_${id}`));
    const minutes = parseNumber(formData.get(`minutes_${id}`));
    if (Number.isNaN(price)) return { error: "יש מחיר שאינו מספר חיובי." };
    if (Number.isNaN(minutes) || (minutes != null && (!Number.isInteger(minutes) || minutes <= 0))) {
      return { error: "הזמן צריך להיות מספר שלם של דקות, גדול מאפס." };
    }
    rows.push({ id: Number(id), price, minutes });
  }

  const supabase = await createClient();
  const { error: profileError } = await supabase
    .from("profiles")
    .update({ hourly_rate: hourlyRate, min_price: minPrice })
    .eq("id", userId);
  if (profileError) return { error: "השמירה לא הצליחה. נסי שוב." };

  // RLS limits every update to the signed-in tech's own rows.
  const results = await Promise.all(
    rows.map((r) =>
      supabase.from("price_list").update({ price: r.price, minutes: r.minutes }).eq("id", r.id),
    ),
  );
  if (results.some((r) => r.error)) return { error: "חלק מהשורות לא נשמרו. נסי שוב." };

  revalidatePath("/price-list");
  return { ok: true };
}
