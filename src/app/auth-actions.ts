"use server";

import { redirect } from "next/navigation";
import { getLocale, getT } from "@/lib/locale";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string } | undefined;

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = text(formData, "full_name");
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");

  if (!fullName) return { error: "צריך למלא שם." };
  if (!email) return { error: "צריך למלא מייל." };
  if (password.length < 6) return { error: "הסיסמה צריכה להיות באורך 6 תווים לפחות." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Starting currency by the signup language (she can change it in her price list): Hebrew ILS, English USD.
    options: { data: { full_name: fullName, currency: (await getLocale()) === "en" ? "USD" : "ILS" } },
  });

  if (error) {
    if (error.code === "user_already_exists") return { error: "כבר יש חשבון עם המייל הזה. אפשר להתחבר." };
    // The only message with Supabase's own (English) text in it, so it is translated here; the form translates the rest.
    const { t } = await getT();
    return { error: t("ההרשמה לא הצליחה: {message}", { message: error.message }) };
  }
  if (!data.session) return { error: "ההרשמה נקלטה. אפשר להתחבר." };

  // The only time the price list opens by itself: once, right after signing up.
  redirect("/price-list?welcome=1");
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "המייל או הסיסמה לא נכונים." };

  redirect("/quotes/new");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
