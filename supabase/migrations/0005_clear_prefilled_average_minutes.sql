-- Existing accounts got the rounded default average as their starting minutes (old trigger).
-- Clear those, so the price list shows only times the tech entered herself.
-- Rows she changed to a different value, and prices, are not touched.
update public.price_list pl
set minutes = null
from public.default_times d
where d.key = pl.item_key
  and pl.minutes = round(d.avg_minutes);
