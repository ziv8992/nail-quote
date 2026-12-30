"use client";

import Link from "next/link";

/** Fired by the menu's "הצעה חדשה" link; the new quote page starts over when it hears it. */
export const NEW_QUOTE_EVENT = "setter:new-quote";

/**
 * The menu's "הצעה חדשה" link. A click while already on /quotes/new is not a fresh navigation (the page is
 * kept alive and keeps its step), so the click also tells the page to start a clean quote.
 */
export function NewQuoteLink({ className }: { className?: string }) {
  return (
    <Link href="/quotes/new" className={className} onClick={() => window.dispatchEvent(new Event(NEW_QUOTE_EVENT))}>
      הצעה חדשה
    </Link>
  );
}
