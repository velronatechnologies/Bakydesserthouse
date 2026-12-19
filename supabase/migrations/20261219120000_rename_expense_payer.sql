begin;

alter table public.baky_expenses
  drop constraint if exists baky_expenses_paid_by_check;

update public.baky_expenses
set paid_by = 'Dharun'
where paid_by = 'Dhaarun';

alter table public.baky_expenses
  alter column paid_by set default 'Dharun';

alter table public.baky_expenses
  add constraint baky_expenses_paid_by_check
  check (paid_by in ('Dharun', 'Aravinth'));

commit;
