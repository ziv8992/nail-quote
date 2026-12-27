"use server";

import { DetectionError, detectComponents, GEMINI_MODEL } from "@/lib/gemini";
import { BUILD_LENGTHS, DETECTABLE, type DetectedItem } from "@/lib/items";
import { createClient, getUserId } from "@/lib/supabase/server";

const BASE_KEYS = new Set<string>(["gel_polish", "gel_fill", ...Object.keys(BUILD_LENGTHS)]);
const MAX_BYTES = 5 * 1024 * 1024;

const AI_ERRORS: Record<DetectionError["kind"], string> = {
  timeout: "הזיהוי לקח יותר מדי זמן ולא הסתיים.",
  busy: "שירות הזיהוי עמוס כרגע.",
  error: "הזיהוי האוטומטי לא הצליח הפעם.",
};

export type DetectResult =
  | { ok: true; quoteId: number; items: DetectedItem[] }
  /** aiFailed: the photo is fine, only the AI failed; she can retry or add items by hand. */
  | { ok: false; error: string; aiFailed: boolean };

function validPath(userId: string, imagePath: string) {
  return new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`).test(imagePath);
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
    return { ok: false, error: "לא הצלחנו לקרוא את התמונה. נסי להעלות שוב.", aiFailed: false };
  }
  if (blob.size > MAX_BYTES) return { ok: false, error: "התמונה גדולה מדי.", aiFailed: false };

  const started = Date.now();
  let result: Awaited<ReturnType<typeof detectComponents>>;
  try {
    result = await detectComponents(Buffer.from(await blob.arrayBuffer()), "image/jpeg");
  } catch (e) {
    const kind = e instanceof DetectionError ? e.kind : "error";
    console.error(`Gemini detection failed (${GEMINI_MODEL}, ${kind}, ${Date.now() - started}ms):`, e);
    return { ok: false, error: AI_ERRORS[kind], aiFailed: true };
  }

  const quoteId = await openQuote(imagePath, { model: GEMINI_MODEL, raw: result.raw, items: result.items });
  if (!quoteId) return { ok: false, error: "לא הצלחנו לשמור את ההצעה. נסי שוב.", aiFailed: false };
  return { ok: true, quoteId, items: result.items };
}

/** After a failed detection: opens the quote with an empty list, for adding items by hand. */
export async function openManual(imagePath: string): Promise<DetectResult> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש.", aiFailed: false };
  if (!validPath(userId, imagePath)) return { ok: false, error: "קובץ התמונה לא תקין.", aiFailed: false };
  const quoteId = await openQuote(imagePath, { model: GEMINI_MODEL, error: true, items: [] });
  if (!quoteId) return { ok: false, error: "לא הצלחנו לשמור את ההצעה. נסי שוב.", aiFailed: false };
  return { ok: true, quoteId, items: [] };
}

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Saves what the tech confirmed. */
export async function saveConfirmation(
  quoteId: number,
  treatment: string,
  items: { item_key: string; count: number }[],
): Promise<SaveResult> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: "צריך להתחבר מחדש." };
  if (!BASE_KEYS.has(treatment)) return { ok: false, error: "צריך לבחור סוג טיפול." };

  const seen = new Set<string>();
  const clean: { item_key: string; count: number }[] = [];
  for (const { item_key, count } of items) {
    const def = DETECTABLE[item_key];
    if (!def || seen.has(item_key)) return { ok: false, error: "יש רכיב לא מוכר ברשימה." };
    seen.add(item_key);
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
  return { ok: true };
}
