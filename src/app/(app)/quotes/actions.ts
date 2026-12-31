"use server";

import { DetectionError, detectComponents, GEMINI_MODEL } from "@/lib/gemini";
import { ART_LEVELS, BASE_KEYS, DETECTABLE, INCLUDED_IN_BASE, STANDALONE, type DetectedItem } from "@/lib/items";
import { averageMinutes, calculateQuote, type PriceItem, type Priced } from "@/lib/pricing";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadTimeSuggestions } from "@/lib/pace";
import { createClient, getUserId } from "@/lib/supabase/server";

const MAX_BYTES = 5 * 1024 * 1024;
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const AI_ERRORS: Record<DetectionError["kind"], string> = {
  timeout: "הניתוח לקח יותר מדי זמן",
  busy: "השירות עמוס כרגע",
  error: "הניתוח לא הצליח הפעם",
};

export type DetectResult =
  /** nailsSeen: how many nails the AI described (its "nails" list), for "להשלים ל-10"; null when unknown. */
  | { ok: true; quoteId: number; items: DetectedItem[]; nailsSeen: number | null }
  /** aiFailed: the photo is fine, only the AI failed; she can retry or add items by hand. */
  | { ok: false; error: string; aiFailed: boolean };

function validPath(userId: string, imagePath: string) {
  return new RegExp(`^${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(imagePath);
}

async function openQuote(imagePath: string, aiDetected: Record<string, unknown>) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("quotes")
    .insert({ image_path: imagePath, ai_detected: aiDetected })
    .select("id")
    .single();
  return data?.id as number | undefined;
}

/** Reads the uploaded photo (her own folder only), asks Gemini, and opens a quote with ai_detected. */
export async function detect(imagePath: string): Promise<DetectResult> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש.", aiFailed: false };
  if (!validPath(userId, imagePath)) return { ok: false, error: "קובץ התמונה לא תקין.", aiFailed: false };

  const supabase = await createClient();
  const { data: blob, error: downloadError } = await supabase.storage.from("inspiration").download(imagePath);
  if (downloadError || !blob) {
    return { ok: false, error: "התמונה לא נקראה. נסי להעלות שוב.", aiFailed: false };
  }
  if (blob.size > MAX_BYTES) return { ok: false, error: "התמונה גדולה מדי.", aiFailed: false };

  const started = Date.now();
  let result: Awaited<ReturnType<typeof detectComponents>>;
  try {
    result = await detectComponents(Buffer.from(await blob.arrayBuffer()), MIME[imagePath.split(".").pop()!]);
  } catch (e) {
    const kind = e instanceof DetectionError ? e.kind : "error";
    console.error(`Gemini detection failed (${GEMINI_MODEL}, ${kind}, ${Date.now() - started}ms):`, e);
    return { ok: false, error: AI_ERRORS[kind], aiFailed: true };
  }

  const quoteId = await openQuote(imagePath, { model: GEMINI_MODEL, raw: result.raw, items: result.items });
  if (!quoteId) return { ok: false, error: "לא הצלחנו לשמור את ההצעה. נסי שוב.", aiFailed: false };
  const nails = (result.raw as { nails?: unknown })?.nails;
  const nailsSeen = Array.isArray(nails) && nails.length > 0 ? nails.length : null;
  return { ok: true, quoteId, items: result.items, nailsSeen };
}

/** After a failed detection: opens the quote with an empty list, for adding items by hand. */
export async function openManual(imagePath: string): Promise<DetectResult> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש.", aiFailed: false };
  if (!validPath(userId, imagePath)) return { ok: false, error: "קובץ התמונה לא תקין.", aiFailed: false };
  const quoteId = await openQuote(imagePath, { model: GEMINI_MODEL, error: true, items: [] });
  if (!quoteId) return { ok: false, error: "לא הצלחנו לשמור את ההצעה. נסי שוב.", aiFailed: false };
  return { ok: true, quoteId, items: [], nailsSeen: null };
}

/** A confirmed component she still has to fill in before the quote can be calculated. */
export type MissingValue = { item_key: string; name: string; perNail: boolean; needPrice: boolean; needMinutes: boolean };

export type { Priced };

export type PriceOutcome =
  | { ok: true; quote: Priced }
  | { ok: false; missing: MissingValue[] }
  | { ok: false; error: string };

/** Saves what the tech confirmed, then calculates the quote. */
export async function saveConfirmation(
  quoteId: number,
  treatment: string,
  items: { item_key: string; count: number }[],
): Promise<PriceOutcome> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  if (!BASE_KEYS.includes(treatment)) return { ok: false, error: "צריך לבחור סוג טיפול." };

  const seen = new Set<string>();
  const clean: { item_key: string; count: number }[] = [];
  for (const { item_key, count } of items) {
    const def = DETECTABLE[item_key];
    // "הסרה בלבד" and what the base includes are never part of a set quote.
    if (!def || seen.has(item_key) || STANDALONE.includes(item_key) || INCLUDED_IN_BASE.includes(item_key)) {
      return { ok: false, error: "יש רכיב לא מוכר ברשימה." };
    }
    seen.add(item_key);
    if ((ART_LEVELS as readonly string[]).includes(item_key) && clean.some((c) => (ART_LEVELS as readonly string[]).includes(c.item_key))) {
      return { ok: false, error: "אפשר לבחור רמת ציור אחת בלבד." };
    }
    if (!Number.isInteger(count) || count < 1 || count > 10) return { ok: false, error: "הכמות צריכה להיות בין 1 ל-10." };
    clean.push({ item_key, count: def.perNail ? count : 1 });
  }

  const supabase = await createClient();
  // RLS: only her own quote can be updated.
  const { data, error } = await supabase
    .from("quotes")
    .update({ corrected: { treatment, items: clean } })
    .eq("id", quoteId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: "השמירה לא הצליחה. נסי שוב." };
  return priceQuote(quoteId, []);
}

export type Entry = { item_key: string; price?: number; minutes?: number; saveToPriceList: boolean };

/** Values she typed on the quote screen for missing prices/times; optionally kept in her price list. */
export async function completeQuote(quoteId: number, entries: Entry[]): Promise<PriceOutcome> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  for (const e of entries) {
    if (e.price !== undefined && !(Number.isFinite(e.price) && e.price >= 0 && e.price <= 100000)) {
      return { ok: false, error: "מחיר צריך להיות מספר בין 0 ל-100,000." };
    }
    if (e.minutes !== undefined && !(Number.isInteger(e.minutes) && e.minutes >= 1 && e.minutes <= 600)) {
      return { ok: false, error: "זמן צריך להיות מספר שלם של דקות, בין 1 ל-600." };
    }
  }
  return priceQuote(quoteId, entries);
}

/**
 * Builds the quote lines from the confirmed list, her price list and default_times, applies values she
 * typed, and runs calculateQuote. When it can be calculated, saves estimated_minutes, price and the breakdown
 * (so history shows what was quoted, even after her price list changes).
 */
async function priceQuote(quoteId: number, entries: Entry[]): Promise<PriceOutcome> {
  const supabase = await createClient();
  const { data: quote } = await supabase.from("quotes").select("corrected").eq("id", quoteId).single();
  const corrected = quote?.corrected as { treatment: string; items: { item_key: string; count: number }[] } | null;
  if (!corrected) return { ok: false, error: "ההצעה לא נמצאה. נסי שוב." };

  const wanted = [{ item_key: corrected.treatment, count: 1 }, ...corrected.items];
  const keys = wanted.map((w) => w.item_key);
  const [{ data: prices, error: e1 }, { data: defaults, error: e2 }] = await Promise.all([
    supabase.from("price_list").select("item_key, name_he, unit, price, minutes, not_offered").in("item_key", keys),
    supabase.from("default_times").select("key, min_minutes, max_minutes").in("key", keys),
  ]);
  if (e1 || e2 || !prices) return { ok: false, error: "המחירון לא נטען. נסי שוב." };

  const byKey = new Map(prices.map((p) => [p.item_key, p]));
  const defaultByKey = new Map((defaults ?? []).map((d) => [d.key, averageMinutes(d.min_minutes, d.max_minutes)]));

  for (const e of entries) {
    const row = byKey.get(e.item_key);
    if (!row || !keys.includes(e.item_key)) return { ok: false, error: "יש רכיב לא מוכר ברשימה." };
    const values: { price?: number; minutes?: number } = {};
    if (e.price !== undefined) values.price = e.price;
    if (e.minutes !== undefined) values.minutes = e.minutes;
    Object.assign(row, values);
    if (e.saveToPriceList && Object.keys(values).length) {
      const { error } = await supabase.from("price_list").update(values).eq("item_key", e.item_key);
      if (error) return { ok: false, error: "השמירה במחירון לא הצליחה. נסי שוב." };
    }
  }

  const lines = wanted.flatMap(({ item_key, count }) => {
    const row = byKey.get(item_key);
    if (!row) return [];
    const item: PriceItem = {
      name_he: row.name_he,
      unit: row.unit,
      price: row.price == null ? null : Number(row.price),
      minutes: row.minutes,
      not_offered: row.not_offered,
      default_minutes: defaultByKey.get(item_key) ?? null,
    };
    return [{ item, count }];
  });
  if (lines.length !== wanted.length) return { ok: false, error: "חלק מהרכיבים לא נמצאו במחירון." };

  const result = calculateQuote(lines);
  if (!result.ok) {
    const missing = wanted
      .map(({ item_key }) => byKey.get(item_key)!)
      .filter((row) => result.missingPrice.includes(row.name_he) || result.missingTime.includes(row.name_he))
      .map((row) => ({
        item_key: row.item_key,
        name: row.name_he,
        perNail: row.unit === "per_nail",
        needPrice: result.missingPrice.includes(row.name_he),
        needMinutes: result.missingTime.includes(row.name_he),
      }));
    return { ok: false, missing };
  }

  const { error } = await supabase
    .from("quotes")
    .update({ estimated_minutes: result.totalMinutes, price: result.totalPrice, breakdown: result })
    .eq("id", quoteId);
  if (error) return { ok: false, error: "לא הצלחנו לשמור את ההצעה. נסי שוב." };
  return { ok: true, quote: result };
}

/** "כמה זמן זה לקח בפועל?": saved on her own priced quote only (RLS). */
export async function saveActualMinutes(quoteId: number, minutes: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
    return { ok: false, error: "זמן צריך להיות מספר שלם של דקות, בין 1 ל-600." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .update({ actual_minutes: minutes })
    .eq("id", quoteId)
    .not("estimated_minutes", "is", null)
    .select("id");
  if (error || !data?.length) return { ok: false, error: "השמירה לא הצליחה. נסי שוב." };
  // The average and the time suggestion in "ההצעות שלי" are recalculated.
  revalidatePath("/quotes");
  return { ok: true };
}

/**
 * "לעדכן את המחירון": only after she approves. Recalculates the suggestion here (nothing from the browser is
 * trusted) and writes only the minutes of the listed components she saw, never a price.
 */
export async function applyTimeSuggestions(ids: number[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  const supabase = await createClient();
  const current = await loadTimeSuggestions(supabase);
  const wanted = new Set(ids);
  const rows = (current?.items ?? []).filter((s) => wanted.has(s.id));
  if (!rows.length) return { ok: false, error: "ההמלצה השתנתה. רענני את הדף." };
  const results = await Promise.all(
    rows.map((s) => supabase.from("price_list").update({ minutes: s.suggested }).eq("id", s.id).select("id")),
  );
  if (results.some((r) => r.error || r.data?.length !== 1)) return { ok: false, error: "המחירון לא עודכן. נסי שוב." };
  revalidatePath("/quotes");
  revalidatePath("/price-list");
  return { ok: true };
}

/** Deletes her quote, then its photo from Storage unless another quote of hers still uses it. */
export async function deleteQuote(quoteId: number): Promise<{ ok: false; error: string }> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("quotes").delete().eq("id", quoteId).select("image_path");
  if (error || !data?.length) return { ok: false, error: "המחיקה לא הצליחה. נסי שוב." };

  const imagePath = data[0].image_path as string | null;
  if (imagePath) {
    const { count } = await supabase
      .from("quotes")
      .select("id", { count: "exact", head: true })
      .eq("image_path", imagePath);
    if (!count) {
      const { error: removeError } = await supabase.storage.from("inspiration").remove([imagePath]);
      if (removeError) console.error("Photo not removed from Storage:", imagePath, removeError);
    }
  }
  redirect("/quotes");
}
