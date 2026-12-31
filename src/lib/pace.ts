import "server-only";
import { timeSuggestions } from "@/lib/pricing";
import type { createClient } from "@/lib/supabase/server";

/** Her timed quotes and price list, turned into the "update your times" suggestion (RLS: her own rows only). */
export async function loadTimeSuggestions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [quotes, prices] = await Promise.all([
    supabase
      .from("quotes")
      .select("id, estimated_minutes, actual_minutes, breakdown")
      .not("estimated_minutes", "is", null)
      .not("actual_minutes", "is", null)
      .order("created_at", { ascending: false }),
    supabase.from("price_list").select("id, name_he, minutes, not_offered"),
  ]);
  if (quotes.error || prices.error) return null;
  const result = timeSuggestions(
    quotes.data.map((q) => ({ ...q, estimated_minutes: q.estimated_minutes! })),
    prices.data,
  );
  // Changes whenever a new actual time is entered, so a "לא עכשיו" lasts until then.
  return result && { ...result, key: quotes.data.map((q) => `${q.id}:${q.actual_minutes}`).join(",") };
}
