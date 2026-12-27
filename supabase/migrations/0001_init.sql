-- nail-quote: stage 1 schema

-- 1. profiles: one row per nail tech
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  hourly_rate numeric(10,2) check (hourly_rate >= 0),   -- per hour, filled in by the tech
  min_price   numeric(10,2) check (min_price >= 0),     -- floor price
  created_at  timestamptz not null default now()
);

-- 2. default_times: sourced starting times per component (read-only for everyone).
--    Only a starting value for the personal price list; the calculation never reads this table.
--    Range = lowest to highest figure across all sources found.
create table public.default_times (
  key          text primary key,
  name_he      text not null,
  unit         text not null check (unit in ('per_set', 'per_nail')),
  min_minutes  integer check (min_minutes > 0),            -- null = no reliable source
  max_minutes  integer,
  avg_minutes  numeric(6,1) generated always as ((min_minutes + max_minutes) / 2.0) stored,
  source       text not null,                              -- 'ממלאת הבונה' when there is no source
  source_urls  text[] not null default '{}',
  sort_order   integer not null default 0,
  check (max_minutes >= min_minutes),
  check ((min_minutes is null) = (max_minutes is null))
);

-- 3. price_list: each tech's personal price list. The ONLY input to the time/price calculation.
create table public.price_list (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_key   text not null,
  name_he    text not null,
  unit       text not null check (unit in ('per_set', 'per_nail')),
  price      numeric(10,2) check (price >= 0),          -- null = "by rate" (hourly_rate × minutes / 60, in code)
  minutes    integer check (minutes > 0),               -- the tech's own time; null = "time missing"
  sort_order integer not null default 0,
  unique (user_id, item_key)
);

-- 4. quotes
create table public.quotes (
  id                bigint generated always as identity primary key,
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  image_path        text,
  ai_detected       jsonb,          -- what the AI identified
  corrected         jsonb,          -- what the tech confirmed / corrected
  estimated_minutes integer check (estimated_minutes >= 0),
  price             numeric(10,2) check (price >= 0),
  actual_minutes    integer check (actual_minutes >= 0),   -- entered after the appointment
  created_at        timestamptz not null default now()
);
create index quotes_user_id_created_at_idx on public.quotes (user_id, created_at desc);

-- RLS
alter table public.profiles      enable row level security;
alter table public.default_times enable row level security;
alter table public.price_list    enable row level security;
alter table public.quotes        enable row level security;

create policy "profiles: read own"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "default_times: read" on public.default_times for select to authenticated using (true);

create policy "price_list: read own"   on public.price_list for select to authenticated using ((select auth.uid()) = user_id);
create policy "price_list: insert own" on public.price_list for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "price_list: update own" on public.price_list for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "price_list: delete own" on public.price_list for delete to authenticated using ((select auth.uid()) = user_id);

create policy "quotes: read own"   on public.quotes for select to authenticated using ((select auth.uid()) = user_id);
create policy "quotes: insert own" on public.quotes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "quotes: update own" on public.quotes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "quotes: delete own" on public.quotes for delete to authenticated using ((select auth.uid()) = user_id);

-- On signup: create the profile and copy default_times into the personal price list
-- (minutes start at the rounded average, or null when there is no source)
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  insert into public.price_list (user_id, item_key, name_he, unit, price, minutes, sort_order)
  select new.id, d.key, d.name_he, d.unit, null, round(d.avg_minutes)::integer, d.sort_order
  from public.default_times d;

  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seed data: every number is quoted verbatim from the listed sources; null = no source ("ממלאת הבונה")
-- BG = https://booksy.com/en-us/s/gel-nails
-- BM = https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells
-- BD = https://booksy.com/en-us/s/nail-designs
-- MN = https://marvelousnailslv.com/blog/nail-art-las-vegas
insert into public.default_times (key, name_he, unit, min_minutes, max_minutes, source, source_urls, sort_order) values
  -- base services
  ('gel_polish', 'לק ג''ל', 'per_set', 45, 60,
   'BG: "| Gel polish manicure | $35 to $60 | 45 to 60 min |"',
   '{https://booksy.com/en-us/s/gel-nails}', 10),
  ('build_short', 'בנייה – קצר', 'per_set', 60, 60,
   'BM (full set, example menu): "| Short | $45 | 60 min |"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 20),
  ('build_medium', 'בנייה – בינוני', 'per_set', 75, 75,
   'BM (full set, example menu): "| Medium | $55 | 75 min |"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 21),
  ('build_long', 'בנייה – ארוך', 'per_set', 90, 90,
   'BM (full set, example menu): "| Long | $65 | 90 min |"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 22),
  ('build_extra_long', 'בנייה – ארוך מאוד', 'per_set', 105, 105,
   'BM (full set, example menu): "| Extra long | $80 | 105 min |"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 23),
  ('gel_fill', 'מילוי', 'per_set', 45, 75,
   'BG: "| Gel nail fill (builder / hard gel) | $40 to $65 | 45 to 75 min |"',
   '{https://booksy.com/en-us/s/gel-nails}', 30),
  ('removal', 'הסרה', 'per_set', 20, 30,
   'BM: "Removal needed: +$15 (or no charge, your call) and +20-30 min"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 40),
  ('cuticle_care', 'טיפול בציפורניים וקוטיקולות (מניקור רוסי)', 'per_set', null, null,
   'ממלאת הבונה', '{}', 50),
  ('shape_change', 'שינוי צורה (אלמונד/סטילטו/קופין)', 'per_set', 15, 45,
   'Booksy salons: Nailedbylily "Shape" $5.00, 15min; Joli Paris Nails "Nail Shape ( other than square)" 45min',
   '{https://booksy.com/en-us/1840988_nailedbylily_nail-salon_29902_brooklyn,https://booksy.com/en-us/1706335_joli-paris-nails_nail-salon_29902_brooklyn}', 60),
  -- nail art levels
  ('nail_art_simple', 'ציור פשוט (נקודות/קווים)', 'per_set', 15, 15,
   'BM: "Simple (French tips, single accent color, basic shapes): +$10, +15 min"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 70),
  ('nail_art_medium', 'ציור בינוני', 'per_set', 30, 30,
   'BM: "Moderate (multiple colors, basic hand-painted designs, simple chrome): +$20, +30 min"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells}', 80),
  ('nail_art_complex', 'ציור מורכב', 'per_set', 45, 90,
   'BM: "Complex (intricate hand-painted art, 3D elements, multiple techniques per nail): +$35+, +45 min or more"; BD: "Hand-painted designs on all nails can add 30 to 90 minutes"',
   '{https://biz.booksy.com/blog/nail-salon-menu-create-a-service-menu-that-sells,https://booksy.com/en-us/s/nail-designs}', 90),
  -- finishes / effects (per set)
  ('chrome', 'כרום', 'per_set', 5, 30,
   'MN: "Chrome / glazed donut: 10–15 min"; BD: chrome powder, ombre, French "add 15 to 30 minutes"; Nailed It Spa: "Chrome Finish has a listed time of 20 minutes"; Lemon Nail Bar: "Add Chrome on Dip/Gel" 5 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://booksy.com/en-us/s/nail-designs,https://www.naileditspa.com/blog/how-much-does-nail-art-cost,https://www.scheduleanyone.com/LemonNailBar/services/}', 100),
  ('french', 'פרנץ''', 'per_set', 5, 30,
   'MN: "Classic French: 15–20 min"; Nailed It Spa: French Tip "listed time of 15 minutes"; BD: 15 to 30 minutes; Lemon Nail Bar: "French Gel" 5 min; Winston''s: "French" 30min; Victorias: "French w/gel" 25 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://www.naileditspa.com/blog/how-much-does-nail-art-cost,https://booksy.com/en-us/s/nail-designs,https://www.scheduleanyone.com/LemonNailBar/services/,https://booksy.com/en-us/1550192_winstons-nail-facial-lounge_nail-salon_15961_west-palm-beach,https://booksy.com/en-us/402090_victorias-perfect-touch_nail-salon_9_new-york}', 110),
  ('ombre', 'אומברה / בייבי בומר', 'per_set', 15, 30,
   'MN: "Ombré / baby boomer: 20–30 min"; BD: 15 to 30 minutes; Victorias: "Airbrush Ombre" 30 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://booksy.com/en-us/s/nail-designs,https://booksy.com/en-us/402090_victorias-perfect-touch_nail-salon_9_new-york}', 120),
  ('cat_eye', 'קאט-איי', 'per_set', 10, 30,
   'MN: "Cat eye: 10–15 min"; Nailed It Spa: "Cat Eye has a listed time of 25 minutes"; Victorias: "Cateyes" 30 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://www.naileditspa.com/blog/how-much-does-nail-art-cost,https://booksy.com/en-us/402090_victorias-perfect-touch_nail-salon_9_new-york}', 130),
  ('glitter', 'גליטר', 'per_set', 10, 10,
   'MN: "Surface glitter: 10 min"',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas}', 140),
  ('matte_top', 'טופ מט', 'per_set', null, null,
   'ממלאת הבונה', '{}', 150),
  ('foil', 'פויל', 'per_set', 15, 25,
   'MN: "Foil: 15–25 min"',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas}', 160),
  ('stickers', 'מדבקות', 'per_set', null, null,
   'ממלאת הבונה', '{}', 170),
  ('stamping', 'סטמפינג', 'per_set', 20, 40,
   'BD: "Stamping adds 20 to 40 minutes."',
   '{https://booksy.com/en-us/s/nail-designs}', 180),
  ('marble', 'שיש / בלומינג', 'per_set', 25, 35,
   'MN: "Marble / blooming gel: 25–35 min"',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas}', 190),
  ('negative_space', 'נגטיב ספייס', 'per_set', 20, 30,
   'MN: "Negative space: 20–30 min"',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas}', 200),
  ('aura', 'אאורה / איירבראש', 'per_set', 20, 30,
   'MN: "Aura / airbrush: 20–30 min"',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas}', 210),
  -- per nail
  ('stone', 'אבן לציפורן', 'per_nail', 3, 20,
   'MN: "Rhinestones & crystals: 3–10 min per nail"; LL Nails: "Add Ons (rhinestones Per Finger)" 10 min; Victorias: "Pixes stone per nails" 20 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://book.heygoldie.com/LLNails/checkout,https://booksy.com/en-us/402090_victorias-perfect-touch_nail-salon_9_new-york}', 220),
  ('charms_3d', 'תלת-ממד / צ''ארמס', 'per_nail', 5, 20,
   'MN: "3D sculpture & charms: 10–20 min per nail"; LL Nails: "Nail charm" 5 min',
   '{https://marvelousnailslv.com/blog/nail-art-las-vegas,https://book.heygoldie.com/LLNails/checkout}', 230),
  ('nail_repair', 'תיקון ציפורן שבורה', 'per_nail', 10, 30,
   'Victorias: "Nail Repair (Per nail)" 10 min; Tooth & Nail: "Nail Repair" 15min; Golden Glamour: "broken-nail repair" 15 min; LL Nails: "Nail Repair" 30 minutes; Winston''s: "Nail repair" 30min',
   '{https://booksy.com/en-us/402090_victorias-perfect-touch_nail-salon_9_new-york,https://booksy.com/en-us/488899_tooth-nail-studio_nail-salon_18229_chicago,https://book.heygoldie.com/Golden-glamour/checkout,https://book.heygoldie.com/LLNails/checkout,https://booksy.com/en-us/1550192_winstons-nail-facial-lounge_nail-salon_15961_west-palm-beach}', 240);
