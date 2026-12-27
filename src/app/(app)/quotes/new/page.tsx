import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, getUserId } from "@/lib/supabase/server";
import { NewQuote, type Option } from "./new-quote";

export const metadata: Metadata = { title: "הצעה חדשה" };

export default function NewQuotePage() {
  return (
    <div>
      <Suspense fallback={<p className="text-center text-muted-foreground">טוען…</p>}>
        <Loader />
      </Suspense>
    </div>
  );
}

async function Loader() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_list")
    .select("item_key, name_he, unit, not_offered")
    .order("sort_order");
  if (error) {
    return <p role="alert" className="text-center text-destructive">המחירון לא נטען. נסי לרענן.</p>;
  }

  const options: Option[] = (data ?? []).map((r) => ({
    key: r.item_key,
    name: r.name_he,
    perNail: r.unit === "per_nail",
    notOffered: r.not_offered,
  }));

  return <NewQuote userId={userId} options={options} />;
}
