"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useLocale, useT } from "@/components/locale-provider";
import { formatMinutes, paceSummary, type TimeSuggestion } from "@/lib/pricing";
import { applyTimeSuggestions } from "./actions";

const DISMISSED = "setter-pace-dismissed";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/**
 * "המלצה" under the average in "ההצעות שלי": her pace against the price list, and new times for the components
 * she used. Nothing changes until she taps "לעדכן את המחירון". "לא עכשיו" hides it until the next actual time.
 */
export function PaceSuggestion({ ratio, count, items, dismissKey }: { ratio: number; count: number; items: TimeSuggestion[]; dismissKey: string }) {
  const t = useT();
  const locale = useLocale();
  const stored = useSyncExternalStore(subscribe, () => localStorage.getItem(DISMISSED), () => dismissKey);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (saved) return <p role="status" className="mt-5 text-center text-sm text-muted-foreground">{t("המחירון עודכן")}</p>;
  if (hidden || stored === dismissKey || !items.length) return null;

  function apply() {
    setError(null);
    startTransition(async () => {
      const result = await applyTimeSuggestions(items.map((s) => s.id));
      if (result.ok) setSaved(true);
      else setError(t(result.error));
    });
  }

  function later() {
    localStorage.setItem(DISMISSED, dismissKey);
    setHidden(true);
  }

  return (
    <section aria-labelledby="pace-title" className="mt-6 bg-beige px-5 py-5 text-center">
      <p id="pace-title" className="eyebrow">{t("המלצה")}</p>
      <p className="mt-2">{paceSummary(ratio, count, locale)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t("החישוב לפי הזמן הכולל של התורים – אותה תוספת יחסית לכל רכיב")}</p>
      <ul className="mx-auto mt-4 max-w-sm space-y-2 text-sm">
        {items.map((s) => (
          <li key={s.id} className="flex items-baseline gap-2">
            <span className="min-w-0 text-start">{t(s.name)}</span>
            <span aria-hidden className="leader max-sm:min-w-2" />
            <span className="shrink-0 whitespace-nowrap tabular-nums">
              <span className="text-muted-foreground">{formatMinutes(s.current, locale)}</span>
              <span aria-hidden className="mx-1.5 text-gold-text">{locale === "he" ? "←" : "→"}</span>
              <span className="sr-only">{t("מוצע:")}</span>
              {formatMinutes(s.suggested, locale)}
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex flex-col items-center gap-3">
        <Button className="h-11 w-full max-w-sm" onClick={apply} disabled={pending}>{t("לעדכן את המחירון")}</Button>
        <button type="button" onClick={later} className="link-gold text-sm">{t("לא עכשיו")}</button>
      </div>
    </section>
  );
}
