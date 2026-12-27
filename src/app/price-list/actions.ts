"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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

  const ids = formData.getAll("id").map(String);
  const rows = [];
  for (const id of ids) {
    const price = parseNumber(formData.get(`price_${id}`));
    const minutes = parseNumber(formData.get(`minutes_${id}`));
    if (Number.isNaN(price)) return { error: "יש מחיר שאינו מספר חיובי." };
    if (Number.isNaN(minutes) || (minutes != null && (!Number.isInteger(minutes) || minutes <= 0))) {
      return { error: "הזמן צריך להיות מספר שלם של דקות, גדול מאפס." };
    }
    // "לא יודעת": her time stays empty and quotes use the default_times average.
    const minutes_unknown = formData.get(`minutes_unknown_${id}`) === "on";
    rows.push({
      id: Number(id),
      price,
      minutes: minutes_unknown ? null : minutes,
      minutes_unknown,
      not_offered: formData.get(`not_offered_${id}`) === "on",
    });
  }

  const supabase = await createClient();
  // RLS limits every update to the signed-in tech's own rows.
  const results = await Promise.all(
    rows.map(({ id, ...values }) => supabase.from("price_list").update(values).eq("id", id)),
  );
  if (results.some((r) => r.error)) return { error: "חלק מהשורות לא נשמרו. נסי שוב." };

  revalidatePath("/price-list");
  // "שמירה והמשך" on the first visit after signup.
  if (formData.get("then") === "new-quote") redirect("/quotes/new");
  return { ok: true };
}
