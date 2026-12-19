begin;

-- Existing expense history keeps its original category. New rows use the new list.
alter table public.baky_expenses
  drop constraint if exists baky_expenses_category_check;

alter table public.baky_expenses
  add constraint baky_expenses_category_check
  check (category in ('Fuel', 'Ice cream & Milk', 'Ice Cream', 'Milk', 'Water', 'Oil', 'Viveha'))
  not valid;

commit;
