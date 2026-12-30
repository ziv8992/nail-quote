"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLocale, useT } from "@/components/locale-provider";
import { actualVsEstimate } from "@/lib/pricing";
import { deleteQuote, saveActualMinutes } from "../actions";

export function ActualTime({ quoteId, estimated, initial }: { quoteId: number; estimated: number; initial: number | null }) {
  const locale = useLocale();
  const t = useT();
  const [value, setValue] = useState(initial == null ? "" : String(initial));
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const minutes = Number(value);
    if (value.trim() === "" || !Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
      return setError(t("מספר שלם של דקות, בין 1 ל-600."));
    }
    startTransition(async () => {
      const result = await saveActualMinutes(quoteId, minutes);
      if (!result.ok) return setError(t(result.error));
      setSaved(minutes);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-center">
      <hr className="rule-gold mb-8" />
      <Label htmlFor="actual_minutes" className="justify-center font-heading text-xl">{t("כמה זמן זה לקח בפועל?")}</Label>
      <div className="flex items-end justify-center gap-6">
        <div className="flex items-baseline gap-2">
          <input
            id="actual_minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            step={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-20 border-0 border-b border-input bg-transparent py-1.5 text-center text-lg tabular-nums outline-none focus:border-primary"
          />
          <span className="text-sm text-muted-foreground">{t("דקות").toLowerCase()}</span>
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t("שומרת…") : t("שמירה")}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {saved != null && !error ? actualVsEstimate(saved, estimated, locale) : ""}
      </p>
    </form>
  );
}

export function DeleteQuote({ quoteId }: { quoteId: number }) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <div className="text-center">
        <button type="button" onClick={() => setConfirming(true)} className="link-gold text-sm text-muted-foreground hover:text-destructive">
          {t("מחיקת ההצעה")}
        </button>
      </div>
    );
  }

  return (
    <div role="alertdialog" aria-labelledby="delete_title" className="space-y-4 border-y border-border py-6 text-center">
      <p id="delete_title" className="font-medium">{t("למחוק את ההצעה והתמונה?")}</p>
      <div className="flex items-center justify-center gap-8">
        <Button
          type="button"
          variant="destructive"
          className="h-11 px-6"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await deleteQuote(quoteId);
              if (result && !result.ok) setError(t(result.error));
            })
          }
        >
          {pending ? t("מוחקת…") : t("כן, למחוק")}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          {t("ביטול")}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
