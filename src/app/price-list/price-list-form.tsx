"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { PRICE_GROUPS } from "@/lib/items";
import { isMissing, type Unit } from "@/lib/pricing";
import { savePriceList, type SaveState } from "./actions";

export type Row = {
  id: number;
  item_key: string;
  name_he: string;
  unit: Unit;
  price: number | null;
  minutes: number | null;
  not_offered: boolean;
};

type Draft = { minutes: string; price: string; not_offered: boolean };

function toNumber(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Rows split into the page's groups; anything not listed lands in the last group. */
function groupRows(rows: Row[]) {
  const last = PRICE_GROUPS.length - 1;
  const groups = PRICE_GROUPS.map((g) => ({ title: g.title, rows: [] as Row[] }));
  for (const r of rows) {
    const i = PRICE_GROUPS.findIndex((g) => g.keys.includes(r.item_key));
    groups[i === -1 ? last : i].rows.push(r);
  }
  return groups.filter((g) => g.rows.length);
}

const fieldClass =
  "w-full min-w-0 rounded-none border-0 border-b border-border bg-transparent px-0 py-1.5 text-base tabular-nums outline-none transition-colors focus:border-primary disabled:opacity-60";

function MissingDot({ id, label }: { id: string; label: string }) {
  return (
    <span id={id} title={label} className="size-1.5 shrink-0 rounded-full bg-warning">
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PriceListForm({ rows, welcome }: { rows: Row[]; welcome: boolean }) {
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
      // Submit manually: the automatic reset after a form action would clear the controlled values.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="mt-8 space-y-6 pb-24 sm:pb-0"
    >
      {welcome && <input type="hidden" name="then" value="new-quote" />}
      {anyMissing && (
        <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span aria-hidden className="size-1.5 rounded-full bg-warning" /> חסר זמן או מחיר
        </p>
      )}

      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col />
          <col className="w-[4.5rem]" />
          <col className="w-[5.5rem]" />
          <col className="w-[4.25rem]" />
        </colgroup>
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="pb-2 text-start font-normal">רכיב</th>
            <th scope="col" className="pb-2 ps-3 text-start font-normal">דקות</th>
            <th scope="col" className="pb-2 ps-3 text-start font-normal">מחיר (₪)</th>
            <th scope="col" className="pb-2 font-normal"><span className="sr-only">לא עושה</span></th>
          </tr>
        </thead>
        {groupRows(rows).map((group) => (
          <tbody key={group.title}>
            <tr>
              <th scope="colgroup" colSpan={4} className="pt-8 pb-1 text-start text-xs font-medium text-muted-foreground">
                {group.title}
              </th>
            </tr>
            {group.rows.map((r) => {
              const d = drafts[r.id];
              const missing = missingOf(r);
              const dim = d.not_offered ? "opacity-40" : "";
              return (
                <tr key={r.id} className="border-b border-border/70">
                  <td className={`py-4 pe-2 align-middle ${dim}`}>
                    <input type="hidden" name="id" value={r.id} />
                    {d.not_offered && <input type="hidden" name={`not_offered_${r.id}`} value="on" />}
                    <span id={`name_${r.id}`}>{r.name_he}</span>
                    {r.unit === "per_nail" && <span className="block text-xs text-muted-foreground">לציפורן</span>}
                  </td>
                  <td className={`py-4 ps-3 align-middle ${dim}`}>
                    <div className="flex items-center gap-1.5">
                      <input
                        name={`minutes_${r.id}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        value={d.minutes}
                        onChange={(e) => update(r.id, { minutes: e.target.value })}
                        aria-label={`דקות: ${r.name_he}`}
                        aria-describedby={missing.time ? `missing_time_${r.id}` : undefined}
                        className={fieldClass}
                      />
                      {missing.time && <MissingDot id={`missing_time_${r.id}`} label="חסר זמן" />}
                    </div>
                  </td>
                  <td className={`py-4 ps-3 align-middle ${dim}`}>
                    <div className="flex items-center gap-1.5">
                      <input
                        name={`price_${r.id}`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        value={d.price}
                        onChange={(e) => update(r.id, { price: e.target.value })}
                        aria-label={`מחיר: ${r.name_he}`}
                        aria-describedby={missing.price ? `missing_price_${r.id}` : undefined}
                        className={fieldClass}
                      />
                      {missing.price && <MissingDot id={`missing_price_${r.id}`} label="חסר מחיר" />}
                    </div>
                  </td>
                  <td className="py-4 ps-2 text-end align-middle">
                    <button
                      type="button"
                      aria-pressed={d.not_offered}
                      aria-label={`לא עושה: ${r.name_he}`}
                      onClick={() => update(r.id, { not_offered: !d.not_offered })}
                      className={`rounded text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring ${
                        d.not_offered ? "font-medium text-foreground underline" : "text-muted-foreground"
                      }`}
                    >
                      לא עושה
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      {/* Fixed to the bottom of the screen on phones; sticky under the table on wider screens. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 backdrop-blur sm:sticky sm:-mx-4">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-3">
          <Button type="submit" className="h-11 px-8" disabled={pending}>
            {pending ? "שומרת…" : welcome ? "שמירה והמשך" : "שמירה"}
          </Button>
          {welcome && (
            <Link href="/quotes/new" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              אמלא אחר כך
            </Link>
          )}
          {state?.ok && !pending && <p className="text-sm text-muted-foreground">נשמר</p>}
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
