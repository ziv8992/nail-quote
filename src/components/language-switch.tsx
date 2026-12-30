"use client";

import { useTransition } from "react";
import { setLocale } from "@/app/locale-actions";
import { useLocale, useT } from "@/components/locale-provider";
import type { Locale } from "@/lib/i18n";

const LABELS: Record<Locale, string> = { he: "עברית", en: "English" };

/**
 * "עברית / English". The choice is kept in a cookie for a year; the page reloads so everything, including
 * pages kept alive in the background, comes back in the new language.
 */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const [pending, startTransition] = useTransition();
  function choose(next: Locale) {
    if (next === locale || pending) return;
    startTransition(async () => {
      await setLocale(next);
      window.location.reload();
    });
  }
  return (
    <div role="group" aria-label={t("בחירת שפה")} className={`flex items-center gap-2 text-xs ${className}`}>
      {(["he", "en"] as const).map((l, i) => (
        <span key={l} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden className="text-gold">/</span>}
          <button
            type="button"
            lang={l}
            aria-pressed={locale === l}
            onClick={() => choose(l)}
            className={locale === l ? "text-foreground" : "text-muted-foreground hover:text-primary"}
          >
            {LABELS[l]}
          </button>
        </span>
      ))}
    </div>
  );
}
