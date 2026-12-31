import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { INCLUDED_IN_BASE } from "@/lib/items";
import { getT } from "@/lib/locale";
import { averageMinutes } from "@/lib/pricing";
import { getCurrency } from "@/lib/profile";
import { CurrencyProvider } from "@/components/currency-provider";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PriceList as PriceListView, type Row } from "./price-list-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("המחירון שלי") };
}

export default async function PriceListPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { t } = await getT();
  return (
    <Suspense fallback={<p className="text-muted-foreground">{t("טוען…")}</p>}>
      <PriceList searchParams={searchParams} />
    </Suspense>
  );
}

async function PriceList({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  const welcome = (await searchParams).welcome === "1";
  const { t } = await getT();

  const supabase = await createClient();
  const [{ data: items, error }, { data: defaults }, currency] = await Promise.all([
    supabase
      .from("price_list")
      .select("id, item_key, name_he, unit, price, minutes, minutes_unknown, not_offered")
      .order("sort_order"),
    supabase.from("default_times").select("key, min_minutes, max_minutes"),
    getCurrency(),
  ]);

  // What every base treatment already includes (cuticle care) is not a row of its own. Its row stays in the database.
  const rows: Row[] = (items ?? []).filter((i) => !INCLUDED_IN_BASE.includes(i.item_key)).map((i) => ({
    id: i.id,
    item_key: i.item_key,
    name_he: i.name_he,
    unit: i.unit,
    price: i.price == null ? null : Number(i.price),
    minutes: i.minutes,
    minutes_unknown: i.minutes_unknown,
    not_offered: i.not_offered,
    // Average from default_times: only for "לא יודעת" (offered only where it exists, shown only once chosen).
    average_minutes: averageMinutes(
      defaults?.find((d) => d.key === i.item_key)?.min_minutes ?? null,
      defaults?.find((d) => d.key === i.item_key)?.max_minutes ?? null,
    ),
  }));

  if (error) {
    return (
      <div>
        <h1 className="font-heading text-3xl">{t("המחירון שלי")}</h1>
        <p role="alert" className="mt-6 text-destructive">{t("המחירון לא נטען. נסי לרענן.")}</p>
      </div>
    );
  }

  return (
    <CurrencyProvider currency={currency}>
      <PriceListView
        rows={rows}
        welcome={welcome}
        title={t(welcome ? "בואי נכיר את הקצב שלך" : "המחירון שלי")}
        subtitle={t(welcome ? "פעם אחת, וזהו" : "הזמנים והמחירים שלך")}
      />
    </CurrencyProvider>
  );
}
