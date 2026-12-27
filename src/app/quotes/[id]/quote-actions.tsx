"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { actualVsEstimate } from "@/lib/pricing";
import { deleteQuote, saveActualMinutes } from "../actions";

export function ActualTime({ quoteId, estimated, initial }: { quoteId: number; estimated: number; initial: number | null }) {
  const [value, setValue] = useState(initial == null ? "" : String(initial));
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const minutes = Number(value);
    if (value.trim() === "" || !Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
      return setError("מספר שלם של דקות, בין 1 ל-600.");
    }
    startTransition(async () => {
      const result = await saveActualMinutes(quoteId, minutes);
      if (!result.ok) return setError(result.error);
      setSaved(minutes);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t pt-6">
      <Label htmlFor="actual_minutes" className="font-medium">כמה זמן זה לקח בפועל?</Label>
      <div className="flex items-end gap-3">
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
            className="h-10 w-24 rounded-lg border border-input bg-background px-3 tabular-nums"
          />
          <span className="text-sm text-muted-foreground">דקות</span>
        </div>
        <Button type="submit" variant="outline" className="h-10" disabled={pending}>
          {pending ? "שומרת…" : "שמירה"}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {saved != null && !error ? actualVsEstimate(saved, estimated) : ""}
      </p>
    </form>
  );
}

export function DeleteQuote({ quoteId }: { quoteId: number }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-sm text-muted-foreground hover:text-destructive">
        מחיקת ההצעה
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-labelledby="delete_title" className="space-y-3 rounded-xl border border-destructive/30 p-4">
      <p id="delete_title" className="font-medium">למחוק את ההצעה והתמונה?</p>
      <div className="flex gap-3">
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await deleteQuote(quoteId);
              if (result && !result.ok) setError(result.error);
            })
          }
        >
          {pending ? "מוחקת…" : "כן, למחוק"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          ביטול
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
