-- "לא יודעת": the tech doesn't know her time for a component. Her minutes stay empty, the quote uses
-- the default_times average (marked "אומדן ממוצע, לא הזמן שלך"), and the row is not "חסר זמן".
alter table public.price_list
  add column minutes_unknown boolean not null default false,
  add constraint price_list_minutes_unknown_empty check (not (minutes_unknown and minutes is not null));
