-- Prices are set only by the tech: no hourly rate and no floor price.
alter table public.profiles
  drop column hourly_rate,
  drop column min_price;

-- "לא עושה": a component the tech doesn't offer. Hidden from quotes and never counted as missing.
alter table public.price_list
  add column not_offered boolean not null default false;
