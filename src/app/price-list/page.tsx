import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PriceList as PriceListView, type Row } from "./price-list-form";

export const metadata: Metadata = { title: "המחירון שלי" };

export default function PriceListPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">טוען…</p>}>
      <PriceList searchParams={searchParams} />
    </Suspense>
  );
}

async function PriceList({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  const welcome = (await searchParams).welcome === "1";

  const supabase = await createClient();
  const { data: items, error } = await supabase
    .from("price_list")
    .select("id, item_key, name_he, unit, price, minutes, not_offered")
    .order("sort_order");

  const rows: Row[] = (items ?? []).map((i) => ({
    id: i.id,
    item_key: i.item_key,
    name_he: i.name_he,
    unit: i.unit,
    price: i.price == null ? null : Number(i.price),
    minutes: i.minutes,
    not_offered: i.not_offered,
  }));

  if (error) {
    return (
      <div>
        <h1 className="font-heading text-3xl">המחירון שלי</h1>
        <p role="alert" className="mt-6 text-destructive">המחירון לא נטען. נסי לרענן.</p>
      </div>
    );
  }

  return (
    <PriceListView
      rows={rows}
      welcome={welcome}
      title={welcome ? "בואי נכיר את הקצב שלך" : "המחירון שלי"}
      subtitle={welcome ? "פעם אחת, וזהו" : "הזמנים והמחירים שלך"}
    />
  );
}
