import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PriceListForm, type Row } from "./price-list-form";

export const metadata: Metadata = { title: "המחירון שלי" };

export default function PriceListPage() {
  return (
    <div>
      <h1 className="font-heading text-3xl">המחירון שלי</h1>
      <p className="mt-2 text-muted-foreground">
        כאן מגדירים פעם אחת כמה זמן לוקח לך כל דבר וכמה הוא עולה. לפי זה נחשב כל הצעת מחיר שלך.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted-foreground">טוען את המחירון…</p>}>
        <PriceList />
      </Suspense>
    </div>
  );
}

async function PriceList() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const { data: items, error } = await supabase
    .from("price_list")
    .select("id, item_key, name_he, unit, price, minutes, not_offered")
    .order("sort_order");

  if (error) {
    return <p role="alert" className="mt-6 text-destructive">לא הצלחנו לטעון את המחירון. נסי לרענן את הדף.</p>;
  }

  const rows: Row[] = (items ?? []).map((i) => ({
    id: i.id,
    item_key: i.item_key,
    name_he: i.name_he,
    unit: i.unit,
    price: i.price == null ? null : Number(i.price),
    minutes: i.minutes,
    not_offered: i.not_offered,
  }));

  return <PriceListForm rows={rows} />;
}
