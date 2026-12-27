"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice } from "@/lib/pricing";
import { completeQuote, type Entry, type MissingValue, type PriceOutcome, type Priced } from "../actions";

const lineName = (l: Priced["lines"][number]) => (l.count > 1 ? `${l.name} (${l.count} ציפורניים)` : l.name);

/** The message for the client, in the wording the tech asked for. She can edit it before sending. */
function clientMessage(q: Priced) {
  return `היי! לפי התמונה ששלחת, הסט כולל: ${q.lines.map(lineName).join(", ")}. זמן משוער: ${formatMinutes(q.totalMinutes)}. מחיר: ${formatPrice(q.totalPrice)}. מתי נוח לך להגיע?`;
}

/** Google Calendar "add event" link. Starts tomorrow at 10:00 only as a placeholder: she picks the real slot there. */
function calendarLink(q: Priced) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + q.totalMinutes * 60_000);
  const details = [
    ...q.lines.map((l) => `• ${lineName(l)}: ${formatMinutes(l.minutes)}`),
    "",
    `זמן משוער: ${formatMinutes(q.totalMinutes)}`,
    `מחיר מומלץ: ${formatPrice(q.totalPrice)}`,
  ].join("\n");
  const query = [
    "action=TEMPLATE",
    `text=${encodeURIComponent("תור ציפורניים")}`,
    `dates=${stamp(start)}/${stamp(end)}`,
    `details=${encodeURIComponent(details)}`,
  ].join("&");
  return `https://calendar.google.com/calendar/render?${query}`;
}

export function QuoteResult({ quoteId, initial, onNew }: { quoteId: number; initial: PriceOutcome; onNew: () => void }) {
  const [outcome, setOutcome] = useState(initial);
  if (outcome.ok) return <Breakdown quote={outcome.quote} onNew={onNew} />;
  if ("missing" in outcome) return <MissingForm quoteId={quoteId} missing={outcome.missing} onDone={setOutcome} />;
  return <p role="alert" className="mt-8 text-sm text-destructive">{outcome.error}</p>;
}

type Draft = { price: string; minutes: string; save: boolean };

function MissingForm({ quoteId, missing, onDone }: { quoteId: number; missing: MissingValue[]; onDone: (o: PriceOutcome) => void }) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(missing.map((m) => [m.item_key, { price: "", minutes: "", save: true }])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (key: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [key]: { ...d[key], ...patch } }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const entries: Entry[] = [];
    for (const m of missing) {
      const d = drafts[m.item_key];
      const entry: Entry = { item_key: m.item_key, saveToPriceList: d.save };
      if (m.needPrice) {
        if (d.price.trim() === "") return setError(`חסר מחיר ל${m.name}.`);
        entry.price = Number(d.price);
      }
      if (m.needMinutes) {
        if (d.minutes.trim() === "") return setError(`חסר זמן ל${m.name}.`);
        entry.minutes = Number(d.minutes);
      }
      entries.push(entry);
    }
    setPending(true);
    const result = await completeQuote(quoteId, entries);
    setPending(false);
    if (!result.ok && "error" in result) return setError(result.error);
    onDone(result);
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      <div>
        <h2 className="font-heading text-xl">חסרים כמה פרטים</h2>
        <p className="mt-1 text-sm text-muted-foreground">כדי לחשב את ההצעה, מלאי את מה שחסר במחירון שלך.</p>
      </div>
      <ul className="divide-y rounded-xl border bg-card">
        {missing.map((m) => {
          const d = drafts[m.item_key];
          return (
            <li key={m.item_key} className="space-y-3 p-4">
              <p className="font-medium">{m.name}</p>
              <div className="flex flex-wrap gap-4">
                {m.needPrice && (
                  <div className="space-y-1">
                    <Label htmlFor={`price_${m.item_key}`} className="text-sm">{m.perNail ? "מחיר לציפורן (₪)" : "מחיר (₪)"}</Label>
                    <input
                      id={`price_${m.item_key}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={d.price}
                      onChange={(e) => set(m.item_key, { price: e.target.value })}
                      className="h-10 w-28 rounded-lg border border-input bg-background px-3"
                    />
                  </div>
                )}
                {m.needMinutes && (
                  <div className="space-y-1">
                    <Label htmlFor={`minutes_${m.item_key}`} className="text-sm">{m.perNail ? "זמן לציפורן (דקות)" : "זמן (דקות)"}</Label>
                    <input
                      id={`minutes_${m.item_key}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={d.minutes}
                      onChange={(e) => set(m.item_key, { minutes: e.target.value })}
                      className="h-10 w-28 rounded-lg border border-input bg-background px-3"
                    />
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={d.save}
                  onChange={(e) => set(m.item_key, { save: e.target.checked })}
                  className="size-4 accent-primary"
                />
                לשמור גם במחירון
              </label>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? "מחשבת…" : "חישוב ההצעה"}
      </Button>
    </form>
  );
}

function Breakdown({ quote, onNew }: { quote: Priced; onNew: () => void }) {
  const [message, setMessage] = useState(() => clientMessage(quote));
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Some browsers block the clipboard API: fall back to selecting the text and copying it.
      const box = document.getElementById("client_message") as HTMLTextAreaElement | null;
      box?.select();
      if (!document.execCommand("copy")) return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mt-8 space-y-6">
      <section className="space-y-3">
        <h2 className="font-heading text-xl">ההצעה</h2>
        <ul className="divide-y rounded-xl border bg-card">
          {quote.lines.map((l) => (
            <li key={l.name} className="flex items-start justify-between gap-3 p-4">
              <div>
                <p>{lineName(l)}</p>
                <p className="text-sm text-muted-foreground">{formatMinutes(l.minutes)}</p>
                {l.averageTime && (
                  <p className="mt-1 inline-block rounded-full bg-warning-background px-2 py-0.5 text-xs font-medium text-warning">
                    {AVERAGE_TIME_LABEL}
                  </p>
                )}
              </div>
              <p className="shrink-0 tabular-nums">{formatPrice(l.price)}</p>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-secondary p-4">
            <dt className="text-sm text-muted-foreground">זמן משוער</dt>
            <dd className="mt-1 font-heading text-2xl">{formatMinutes(quote.totalMinutes)}</dd>
          </div>
          <div className="rounded-xl bg-secondary p-4">
            <dt className="text-sm text-muted-foreground">מחיר מומלץ</dt>
            <dd className="mt-1 font-heading text-2xl tabular-nums">{formatPrice(quote.totalPrice)}</dd>
          </div>
        </dl>
        {quote.usesAverageTime && (
          <p className="text-sm text-muted-foreground">
            בחלק מהרכיבים אין לך זמן במחירון, אז הזמן שלהם הוא {AVERAGE_TIME_LABEL}.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <Label htmlFor="client_message" className="font-medium">ההודעה ללקוחה</Label>
        <textarea
          id="client_message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          className="w-full rounded-xl border border-input bg-background p-3 leading-relaxed"
        />
        <div className="grid grid-cols-2 gap-3">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants(), "h-11")}
          >
            שליחה בוואטסאפ
          </a>
          <Button type="button" variant="outline" className="h-11" onClick={copy}>
            {copied ? "ההודעה הועתקה" : "העתקת ההודעה"}
          </Button>
        </div>
        <span aria-live="polite" className="sr-only">{copied ? "ההודעה הועתקה" : ""}</span>
      </section>

      <section className="space-y-2">
        <a
          href={calendarLink(quote)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full")}
        >
          הוספה ליומן
        </a>
        <p className="text-sm text-muted-foreground">
          נפתח ביומן Google שלך עם משך התור. בוחרים שם את התאריך והשעה.
        </p>
      </section>

      <Button variant="ghost" className="w-full" onClick={onNew}>
        הצעה חדשה
      </Button>
    </div>
  );
}
