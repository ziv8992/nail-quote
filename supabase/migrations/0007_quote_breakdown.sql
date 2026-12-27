-- Stage 4: history. Keep the calculated breakdown on the quote (lines, totals, average-time marks),
-- so an old quote shows what was quoted even after the tech changes her price list.
alter table public.quotes add column breakdown jsonb;

comment on column public.quotes.breakdown is
  'calculateQuote result at the time of the quote: lines (name, count, minutes, price, averageTime), totalMinutes, totalPrice.';
