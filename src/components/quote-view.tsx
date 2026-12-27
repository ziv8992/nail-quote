"use client";

import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import { QuoteSummary, lineName } from "@/components/quote-summary";
import { formatMinutes, formatPrice, type Priced } from "@/lib/pricing";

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
export function QuoteView({
  quote,
  imageUrl,
  title = "ההצעה שלך",
  subtitle,
  children,
}: {
  quote: Priced;
  imageUrl?: string | null;
  title?: string;
  subtitle?: string;
  /** Extra sections under the message (history: actual time, delete). */
  children?: React.ReactNode;
}) {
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
    // Desktop: photo and numbers on one side, message and actions on the other, so it all fits one screen.
    <div className="page-wide space-y-8 md:grid md:grid-cols-2 md:items-start md:gap-12 md:space-y-0">
      <div>
        {imageUrl && (
          <div className="photo-frame photo-melt -mx-5 mb-1 aspect-[16/10] sm:mx-0 md:aspect-[2/1]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="תמונת ההשראה" className="size-full object-cover" />
          </div>
        )}
        <h2 className="text-center font-heading text-2xl sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-center text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mb-4" />
        <QuoteSummary quote={quote} />
      </div>

      <div className="space-y-8">
      <section className="space-y-3">
        <Label htmlFor="client_message" className="eyebrow">הודעה ללקוחה</Label>
        <textarea
          id="client_message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="w-full border border-border bg-beige p-4 leading-relaxed outline-none focus:border-gold"
        />
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants(), "h-12 w-full")}
        >
          שליחה בוואטסאפ
        </a>
        <div className="flex items-center justify-center gap-8 pt-2 text-sm">
          <a href={calendarLink(quote)} target="_blank" rel="noopener noreferrer" className="link-gold">
            הוספה ליומן
          </a>
          <button type="button" onClick={copy} className="link-gold">
            {copied ? "ההודעה הועתקה" : "העתקה"}
          </button>
        </div>
        <span aria-live="polite" className="sr-only">{copied ? "ההודעה הועתקה" : ""}</span>
      </section>
      {children}
      </div>
    </div>
  );
}
