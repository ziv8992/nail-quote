import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, getUserId } from "@/lib/supabase/server";
import { NewQuote, type Option } from "./new-quote";

export const metadata: Metadata = { title: "הצעה חדשה" };

export default function NewQuotePage() {
  return (
    <div>
      <h1 className="font-heading text-3xl">הצעה חדשה</h1>
      <p className="mt-2 text-muted-foreground">
        מעלים את התמונה ששלחה הלקוחה ובוחרים סוג טיפול. אחר כך מאשרים מה זוהה בעיצוב.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted-foreground">טוען…</p>}>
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
    return <p role="alert" className="mt-6 text-destructive">לא הצלחנו לטעון את המחירון. נסי לרענן את הדף.</p>;
  }

  const options: Option[] = (data ?? []).map((r) => ({
    key: r.item_key,
    name: r.name_he,
    perNail: r.unit === "per_nail",
    notOffered: r.not_offered,
  }));

  return <NewQuote userId={userId} options={options} />;
}
