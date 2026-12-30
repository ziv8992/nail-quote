-- 0009: what the base includes, and new price list rows.

-- "הסרה" becomes a standalone service. Name only: her price and time stay as they are.
update public.default_times set name_he = 'הסרה בלבד' where key = 'removal';
update public.price_list   set name_he = 'הסרה בלבד' where item_key = 'removal';

-- New rows, with no sourced time (the tech fills it in, like matte_top / stickers).
insert into public.default_times (key, name_he, unit, min_minutes, max_minutes, source, sort_order) values
  ('biab',            'חיזוק (BIAB / רבר בייס)', 'per_set',  null, null, 'ממלאת הבונה', 24),
  ('gel_pedicure',    'פדיקור ג''ל',             'per_set',  null, null, 'ממלאת הבונה', 35),
  ('encapsulation',   'אינקפסולציה',             'per_nail', null, null, 'ממלאת הבונה', 225),
  ('foreign_removal', 'הסרת עבודה ממקום אחר',    'per_set',  null, null, 'ממלאת הבונה', 245);

-- Existing techs get the new rows empty; nothing already filled in changes.
insert into public.price_list (user_id, item_key, name_he, unit, price, minutes, sort_order)
select p.id, d.key, d.name_he, d.unit, null, null, d.sort_order
from public.profiles p
cross join public.default_times d
where d.key in ('biab', 'gel_pedicure', 'encapsulation', 'foreign_removal')
on conflict (user_id, item_key) do nothing;
