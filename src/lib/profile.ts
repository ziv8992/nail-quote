import "server-only";
import { cache } from "react";
import { toCurrency, type Currency } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

/** The signed-in tech's currency (profiles.currency). ILS when there is no profile row. */
export const getCurrency = cache(async (): Promise<Currency> => {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("currency").maybeSingle();
  return toCurrency(data?.currency);
});
