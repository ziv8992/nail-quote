import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PriceListForm, type Row } from "./price-list-form";

export const metadata: Metadata = { title: "המחירון שלי" };

export default function PriceListPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">טוען את המחירון…</p>}>
      <PriceList />
    </Suspense>
  );
}

async function PriceList() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const [{ data: profile }, { data: items, error }] = await Promise.all([
    supabase.from("profiles").select("full_name, hourly_rate, min_price").eq("id", userId).single(),
    supabase.from("price_list").select("id, name_he, unit, price, minutes").order("sort_order"),
  ]);

  if (error || !profile) {
    return <p role="alert" className="text-destructive">לא הצלחנו לטעון את המחירון. נסי לרענן את הדף.</p>;
  }

  const rows: Row[] = (items ?? []).map((i) => ({
    id: i.id,
    name_he: i.name_he,
    unit: i.unit,
    price: i.price == null ? null : Number(i.price),
    minutes: i.minutes,
  }));

  return (
    <div>
      <h1 className="font-heading text-3xl">המחירון שלי</h1>
      <p className="mt-2 text-muted-foreground">
        {profile.full_name ? `${profile.full_name}, ` : ""}הזמנים והמחירים כאן הם שלך, וההצעות מחושבות רק לפיהם. הזמנים
        שמולאו מראש הם רק נקודת התחלה ממקורות בענף, ואפשר לשנות כל אחד מהם.
      </p>
      <PriceListForm
        rows={rows}
        hourlyRate={profile.hourly_rate == null ? null : Number(profile.hourly_rate)}
        minPrice={profile.min_price == null ? null : Number(profile.min_price)}
      />
    </div>
  );
}
