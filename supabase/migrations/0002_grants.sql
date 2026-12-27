-- New Supabase projects do not grant table access to API roles automatically.
-- Grant only what the app needs to signed-in users; RLS still limits every row to its owner.
-- anon (signed-out visitors) gets nothing.

grant select, update                 on public.profiles      to authenticated;
grant select                         on public.default_times to authenticated;
grant select, insert, update, delete on public.price_list    to authenticated;
grant select, insert, update, delete on public.quotes        to authenticated;
