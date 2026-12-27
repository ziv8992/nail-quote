-- The personal price list starts empty: one row per component, with no minutes and no price.
-- The tech fills everything in herself. default_times stays as a hidden fallback for time only.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  insert into public.price_list (user_id, item_key, name_he, unit, price, minutes, sort_order)
  select new.id, d.key, d.name_he, d.unit, null, null, d.sort_order
  from public.default_times d;

  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
