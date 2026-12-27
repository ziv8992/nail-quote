"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice, unitPrice, type Unit } from "@/lib/pricing";
import { savePriceList, type SaveState } from "./actions";

export type Row = {
  id: number;
  name_he: string;
  unit: Unit;
  price: number | null;
  minutes: number | null;
};

const UNIT_LABEL: Record<Unit, string> = { per_set: "לסט", per_nail: "לציפורן" };

function toNumber(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function PriceListForm({
  rows,
  hourlyRate,
  minPrice,
}: {
  rows: Row[];
  hourlyRate: number | null;
  minPrice: number | null;
}) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePriceList, undefined);
  const [rate, setRate] = useState(hourlyRate?.toString() ?? "");
  const [minutes, setMinutes] = useState<Record<number, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.minutes?.toString() ?? ""])),
  );

  const rateValue = toNumber(rate);
  const missing = rows.filter((r) => toNumber(minutes[r.id]) == null);

  return (
    <form action={formAction} className="mt-6 space-y-6">
      <fieldset className="grid grid-cols-2 gap-4 rounded-xl border bg-card p-4">
        <legend className="px-1 text-sm font-medium">התעריף שלך</legend>
        <div className="space-y-1.5">
          <Label htmlFor="hourly_rate">תעריף לשעה (₪)</Label>
          <Input
            id="hourly_rate"
            name="hourly_rate"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="min_price">מחיר רצפה (₪)</Label>
          <Input
            id="min_price"
            name="min_price"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            defaultValue={minPrice ?? ""}
          />
        </div>
        {rateValue == null && (
          <p className="col-span-2 text-sm text-warning">
            בלי תעריף לשעה אי אפשר לחשב מחיר לרכיבים שהמחיר שלהם &quot;לפי תעריף&quot;.
          </p>
        )}
      </fieldset>

      {missing.length > 0 && (
        <div role="status" className="rounded-xl bg-warning-background p-4 text-sm text-warning">
          ל-{missing.length === 1 ? "רכיב אחד" : `${missing.length} רכיבים`} חסר זמן. צריך למלא את הזמן לפני שאפשר
          לחשב הצעה שכוללת אותם.
        </div>
      )}

      <ul className="divide-y rounded-xl border bg-card">
        {rows.map((r) => {
          const m = toNumber(minutes[r.id]);
          const byRate = unitPrice({ ...r, price: null, minutes: m }, rateValue);
          return (
            <li key={r.id} className="p-4">
              <input type="hidden" name="id" value={r.id} />
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{r.name_he}</span>
                <span className="text-xs text-muted-foreground">{UNIT_LABEL[r.unit]}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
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
                    value={minutes[r.id]}
                    onChange={(e) => setMinutes((s) => ({ ...s, [r.id]: e.target.value }))}
                    aria-invalid={m == null}
                    aria-describedby={m == null ? `missing_${r.id}` : undefined}
                  />
                  {m == null && (
                    <p id={`missing_${r.id}`} className="text-xs font-medium text-warning">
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
                    defaultValue={r.price ?? ""}
                    placeholder="לפי תעריף"
                  />
                  <p className="text-xs text-muted-foreground">
                    לפי תעריף: {byRate == null ? "—" : formatPrice(byRate)}
                  </p>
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
