import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getT } from "@/lib/locale";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getCurrency } from "@/lib/profile";
import { CurrencyProvider } from "@/components/currency-provider";
import { NewQuote, type Option } from "./new-quote";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("הצעה חדשה") };
}

export default async function NewQuotePage() {
  const { t } = await getT();
  return (
    <div>
      <Suspense fallback={<p className="text-center text-muted-foreground">{t("טוען…")}</p>}>
        <Loader />
      </Suspense>
    </div>
  );
}

async function Loader() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const [{ data, error }, currency] = await Promise.all([
    supabase.from("price_list").select("item_key, name_he, unit, not_offered").order("sort_order"),
    getCurrency(),
  ]);
  if (error) {
    const { t } = await getT();
    return <p role="alert" className="text-center text-destructive">{t("המחירון לא נטען. נסי לרענן.")}</p>;
  }

  const options: Option[] = (data ?? []).map((r) => ({
    key: r.item_key,
    name: r.name_he,
    perNail: r.unit === "per_nail",
    notOffered: r.not_offered,
  }));

  return (
    <CurrencyProvider currency={currency}>
      <NewQuote userId={userId} options={options} />
    </CurrencyProvider>
  );
}
