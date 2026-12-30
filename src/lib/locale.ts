import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE, toLocale, tr, type Locale } from "@/lib/i18n";

/** The language chosen with "עברית / English" (a cookie); Hebrew by default. Reads cookies: call inside Suspense. */
export const getLocale = cache(async (): Promise<Locale> => toLocale((await cookies()).get(LOCALE_COOKIE)?.value));

/** For server components and actions: a translator for the chosen language. */
export async function getT() {
  const locale = await getLocale();
  return { locale, t: (he: string, vars?: Record<string, string | number>) => tr(locale, he, vars) };
}
