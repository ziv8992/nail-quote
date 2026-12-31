-- Currency is the tech's own setting, not tied to the site language.
-- Changing it only changes the symbol: prices are never converted.
alter table public.profiles
  add column currency text not null default 'ILS'
  check (currency in ('ILS', 'USD', 'EUR', 'GBP'));

-- Signup default: the app sends 'ILS' (Hebrew) or 'USD' (English) in the signup metadata.
-- Anything else falls back to 'ILS'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, currency)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'currency' in ('ILS', 'USD', 'EUR', 'GBP')
         then new.raw_user_meta_data ->> 'currency' else 'ILS' end
  );

  insert into public.price_list (user_id, item_key, name_he, unit, price, minutes, sort_order)
  select new.id, d.key, d.name_he, d.unit, null, null, d.sort_order
  from public.default_times d;

  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
