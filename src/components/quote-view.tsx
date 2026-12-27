"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import { AVERAGE_TIME_LABEL, formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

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

/** The quote breakdown, the client message and the send/copy/calendar buttons. Used on the result screen and in history. */
export function QuoteView({ quote }: { quote: Priced }) {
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
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-heading text-xl">ההצעה שלך</h2>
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
      </section>

      <section className="space-y-3">
        <Label htmlFor="client_message" className="font-medium">הודעה ללקוחה</Label>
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
      </section>
    </div>
  );
}
