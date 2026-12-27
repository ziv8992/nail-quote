"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isMissing, type Unit } from "@/lib/pricing";
import { savePriceList, type SaveState } from "./actions";

export type Row = {
  id: number;
  name_he: string;
  unit: Unit;
  price: number | null;
  minutes: number | null;
  not_offered: boolean;
};

type Draft = { minutes: string; price: string; not_offered: boolean };

const UNIT_LABEL: Record<Unit, string> = { per_set: "לסט", per_nail: "לציפורן" };

function toNumber(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function PriceListForm({ rows }: { rows: Row[] }) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePriceList, undefined);
  // Controlled, so "missing" marks update while typing and survive the post-save form reset.
  const [drafts, setDrafts] = useState<Record<number, Draft>>(() =>
    Object.fromEntries(
      rows.map((r) => [
        r.id,
        { minutes: r.minutes?.toString() ?? "", price: r.price?.toString() ?? "", not_offered: r.not_offered },
      ]),
    ),
  );
  const update = (id: number, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const missingOf = (r: Row) => {
    const d = drafts[r.id];
    return isMissing({ ...r, minutes: toNumber(d.minutes), price: toNumber(d.price), not_offered: d.not_offered });
  };
  const anyMissing = rows.some((r) => {
    const m = missingOf(r);
    return m.time || m.price;
  });

  return (
    <form
      // Submit manually: the automatic reset after a form action unchecks controlled checkboxes.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="mt-8 space-y-5"
    >
      <div>
        <h2 className="font-heading text-xl">כמה זמן לוקח לך כל דבר, וכמה הוא עולה?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          מילאנו זמנים ממוצעים ממחירוני סלונים. שני כל אחד לקצב שלך, וסמני &apos;לא עושה&apos; על מה שלא רלוונטי.
        </p>
      </div>

      {anyMissing && (
        <div role="status" className="rounded-xl bg-warning-background p-4 text-sm text-warning">
          לחלק מהפעולות חסר זמן או מחיר (מסומנות למטה). מלאי אותן כדי שנוכל לחשב.
        </div>
      )}

      <ul className="divide-y rounded-xl border bg-card">
        {rows.map((r) => {
          const d = drafts[r.id];
          const missing = missingOf(r);
          return (
            <li key={r.id} className="p-4">
              <input type="hidden" name="id" value={r.id} />
              <div className="flex items-center justify-between gap-3">
                <div className={d.not_offered ? "text-muted-foreground" : undefined}>
                  <span className="font-medium">{r.name_he}</span>{" "}
                  <span className="text-xs text-muted-foreground">{UNIT_LABEL[r.unit]}</span>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    name={`not_offered_${r.id}`}
                    checked={d.not_offered}
                    onChange={(e) => update(r.id, { not_offered: e.target.checked })}
                    className="size-4 accent-primary"
                  />
                  לא עושה
                </label>
              </div>
              <div className={`mt-3 grid grid-cols-2 gap-3 ${d.not_offered ? "opacity-50" : ""}`}>
                <div className="space-y-1">
                  <Label htmlFor={`minutes_${r.id}`} className="text-xs text-muted-foreground">
                    דקות
                  </Label>
                  <Input
                    id={`minutes_${r.id}`}
                    name={`minutes_${r.id}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={d.minutes}
                    onChange={(e) => update(r.id, { minutes: e.target.value })}
                    aria-invalid={missing.time}
                    aria-describedby={missing.time ? `missing_time_${r.id}` : undefined}
                  />
                  {missing.time && (
                    <p id={`missing_time_${r.id}`} className="text-xs font-medium text-warning">
                      חסר זמן
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`price_${r.id}`} className="text-xs text-muted-foreground">
                    מחיר (₪)
                  </Label>
                  <Input
                    id={`price_${r.id}`}
                    name={`price_${r.id}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={d.price}
                    onChange={(e) => update(r.id, { price: e.target.value })}
                    aria-invalid={missing.price}
                    aria-describedby={missing.price ? `missing_price_${r.id}` : undefined}
                  />
                  {missing.price && (
                    <p id={`missing_price_${r.id}`} className="text-xs font-medium text-warning">
                      חסר מחיר
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur flex items-center gap-4">
        <Button type="submit" className="h-11 px-8" disabled={pending}>
          {pending ? "שומרת…" : "שמירת המחירון"}
        </Button>
        {state?.ok && !pending && <p className="text-sm text-muted-foreground">המחירון נשמר.</p>}
        {state?.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
