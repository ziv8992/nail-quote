"use client";

import { createContext, useContext, useEffect } from "react";
import { dirOf, tr, type Locale } from "@/lib/i18n";

const LocaleContext = createContext<Locale>("he");

/** Gives client components the chosen language, and keeps <html lang dir> in step with it. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirOf(locale);
  }, [locale]);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const useLocale = () => useContext(LocaleContext);

/** t("טקסט בעברית", { name }) → the text in the chosen language. */
export function useT() {
  const locale = useLocale();
  return (he: string, vars?: Record<string, string | number>) => tr(locale, he, vars);
}
