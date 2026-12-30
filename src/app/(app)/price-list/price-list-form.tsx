"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { BASE_INCLUDES, BASE_KEYS, DESCRIPTIONS, PRICE_GROUPS } from "@/lib/items";
import { formatMinutes, formatPrice, isMissing, type Unit } from "@/lib/pricing";
import { savePriceList } from "./actions";

export type Row = {
  id: number;
  item_key: string;
  name_he: string;
  unit: Unit;
  price: number | null;
  minutes: number | null;
  minutes_unknown: boolean;
  not_offered: boolean;
  average_minutes: number | null;
};

type Draft = { minutes: string; price: string; not_offered: boolean; minutes_unknown: boolean };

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

/**
 * View mode by default, like a salon menu; "עריכה" opens the table. The first visit after signup opens in edit mode.
 * The rows always come from the server (props), never from a copy kept in state: with Cache Components, Next keeps
 * pages alive in the background (<Activity>), so state from an earlier visit (e.g. the empty list right after
 * signup) would otherwise come back when she returns. New rows from the server reset the view and the form.
 */
export function PriceList({ rows, welcome, title, subtitle }: { rows: Row[]; welcome: boolean; title: string; subtitle: string }) {
  const [editing, setEditing] = useState(welcome);
  const [saved, setSaved] = useState(false);
  const [seen, setSeen] = useState({ rows, welcome, version: 0 });
  if (seen.rows !== rows || seen.welcome !== welcome) {
    // Fresh data from the server (a new visit or the refresh after saving): drop any stale draft.
    setSeen({ rows, welcome, version: seen.version + 1 });
    setEditing(welcome);
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="font-heading text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-2 text-muted-foreground">{subtitle}</p>
        {!editing && (
          <Button variant="outline" className="mt-4 text-sm" onClick={() => { setSaved(false); setEditing(true); }}>
            עריכה
          </Button>
        )}
      </div>
      {editing ? (
        <PriceListForm
          key={seen.version}
          rows={rows}
          welcome={welcome}
          onSaved={() => { setSaved(true); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <MenuView rows={rows} saved={saved} />
      )}
    </div>
  );
}

function MenuView({ rows, saved }: { rows: Row[]; saved: boolean }) {
  const groups = groupRows(rows.filter((r) => !r.not_offered));
  const none = <span className="text-muted-foreground/60" aria-label="חסר">—</span>;
  return (
    // Desktop: the groups flow in two columns, so the whole menu fits on one screen.
    <div className="page-wide mt-5 space-y-8 md:columns-2 md:gap-12 xl:columns-3 md:space-y-0 [&>section]:break-inside-avoid md:[&>section]:mb-5">
      <p aria-live="polite" className="sr-only">{saved ? "נשמר" : ""}</p>
      {groups.map((group) => (
        <section key={group.title}>
          <h2 className="eyebrow mb-4 text-center">{group.title}</h2>
          <ul className="space-y-3">
            {group.rows.map((r) => (
              <li key={r.id}>
                <div className="flex items-baseline gap-3">
                  <span>
                    {r.name_he}
                    <span className="ms-2 text-xs text-muted-foreground">
                  {r.minutes != null ? (
                    formatMinutes(r.minutes)
                  ) : r.minutes_unknown && r.average_minutes != null ? (
                    <span>כ-{formatMinutes(r.average_minutes)} · ממוצע</span>
                  ) : (
                    none
                  )}
                  {r.unit === "per_nail" && " · לציפורן"}
                    </span>
                  </span>
                  <span aria-hidden className="leader" />
                  <span className="shrink-0 font-heading text-lg tabular-nums">{r.price != null ? formatPrice(r.price) : none}</span>
                </div>
                {DESCRIPTIONS[r.item_key] && <p className="mt-0.5 text-xs text-muted-foreground">{DESCRIPTIONS[r.item_key]}</p>}
                {BASE_KEYS.includes(r.item_key) && <p className="mt-0.5 text-xs text-muted-foreground">{BASE_INCLUDES}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PriceListForm({
  rows,
  welcome,
  onSaved,
  onCancel,
}: {
  rows: Row[];
  welcome: boolean;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Controlled, so "missing" marks update while typing and survive the post-save form reset.
  const [drafts, setDrafts] = useState<Record<number, Draft>>(() =>
    Object.fromEntries(
      rows.map((r) => [
        r.id,
        {
          minutes: r.minutes?.toString() ?? "",
          price: r.price?.toString() ?? "",
          not_offered: r.not_offered,
          minutes_unknown: r.minutes_unknown,
        },
      ]),
    ),
  );
  const update = (id: number, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const missingOf = (r: Row) => {
    const d = drafts[r.id];
    return isMissing({
      ...r,
      minutes: d.minutes_unknown ? null : toNumber(d.minutes),
      price: toNumber(d.price),
      not_offered: d.not_offered,
      minutes_unknown: d.minutes_unknown,
    });
  };
  const anyMissing = rows.some((r) => {
    const m = missingOf(r);
    return m.time || m.price;
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          // On the welcome visit the action redirects to a new quote.
          const result = await savePriceList(undefined, data);
          if (result?.error) return setError(result.error);
          // Read the list back from the database. Inside the same transition, the form stays on "שומרת…"
          // and the menu appears only with the fresh rows, never with the drafts or an old copy.
          router.refresh();
          onSaved();
        });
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
              <th scope="colgroup" colSpan={4} className="eyebrow pt-8 pb-1 text-start">
                {group.title}
              </th>
            </tr>
            {group.rows.map((r) => {
              const d = drafts[r.id];
              const missing = missingOf(r);
              const dim = d.not_offered ? "opacity-40" : "";
              const canNotKnow = r.average_minutes != null;
              const unknown = canNotKnow && d.minutes_unknown;
              // Explanation and "כולל…": in the name column on wider screens; on phones, where that column is
              // narrow, a full-width line under the row (below the time and price fields).
              const notes = [DESCRIPTIONS[r.item_key], BASE_KEYS.includes(r.item_key) ? BASE_INCLUDES : undefined].filter(Boolean);
              const line = "border-b border-border/70";
              return (
                <Fragment key={r.id}>
                <tr className={unknown ? "" : notes.length ? `${line} max-sm:border-b-0` : line}>
                  <td className={`py-4 pe-2 align-middle ${dim}`}>
                    <input type="hidden" name="id" value={r.id} />
                    {d.not_offered && <input type="hidden" name={`not_offered_${r.id}`} value="on" />}
                    {unknown && <input type="hidden" name={`minutes_unknown_${r.id}`} value="on" />}
                    <span id={`name_${r.id}`}>{r.name_he}</span>
                    {DESCRIPTIONS[r.item_key] && <span className="hidden text-xs text-muted-foreground sm:block">{DESCRIPTIONS[r.item_key]}</span>}
                    {r.unit === "per_nail" && <span className="block text-xs text-muted-foreground">לציפורן</span>}
                    {BASE_KEYS.includes(r.item_key) && <span className="hidden text-xs text-muted-foreground sm:block">{BASE_INCLUDES}</span>}
                  </td>
                  <td className={`py-4 ps-3 align-middle ${dim}`}>
                    <div className="flex items-center gap-1.5">
                      <input
                        name={`minutes_${r.id}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        value={unknown ? "" : d.minutes}
                        disabled={unknown}
                        onChange={(e) => update(r.id, { minutes: e.target.value })}
                        aria-label={`דקות: ${r.name_he}`}
                        aria-describedby={missing.time ? `missing_time_${r.id}` : unknown ? `unknown_hint_${r.id}` : undefined}
                        className={fieldClass}
                      />
                      {missing.time && <MissingDot id={`missing_time_${r.id}`} label="חסר זמן" />}
                    </div>
                    {canNotKnow && (
                      <button
                        type="button"
                        aria-pressed={unknown}
                        aria-label={`לא יודעת את הזמן: ${r.name_he}`}
                        onClick={() => update(r.id, { minutes_unknown: !d.minutes_unknown, minutes: "" })}
                        className={`mt-1.5 rounded text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring ${
                          unknown ? "font-medium text-foreground underline" : "text-muted-foreground"
                        }`}
                      >
                        לא יודעת
                      </button>
                    )}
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
                {notes.length > 0 && (
                  <tr className={`sm:hidden ${unknown ? "" : line}`}>
                    <td colSpan={4} className={`pb-4 text-xs text-muted-foreground ${dim}`}>
                      {notes.map((n) => <p key={n}>{n}</p>)}
                    </td>
                  </tr>
                )}
                {unknown && (
                  <tr className="border-b border-border/70">
                    <td colSpan={4} id={`unknown_hint_${r.id}`} className={`pb-3 text-xs text-muted-foreground ${dim}`}>
                      נשלים לפי זמן ממוצע ממחירוני סלונים
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        ))}
      </table>

      {/* Fixed to the bottom of the screen on phones; sticky under the table on wider screens. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur sm:sticky sm:-mx-5">
        <div className="mx-auto flex max-w-2xl items-center gap-6 px-5 py-3">
          <Button type="submit" className="h-12 px-10" disabled={pending}>
            {pending ? "שומרת…" : welcome ? "שמירה והמשך" : "שמירה"}
          </Button>
          {welcome ? (
            <Link href="/quotes/new" className="link-gold text-sm text-muted-foreground">
              אמלא אחר כך
            </Link>
          ) : (
            <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
              ביטול
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
