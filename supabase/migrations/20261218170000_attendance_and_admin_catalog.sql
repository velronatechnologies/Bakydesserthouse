begin;

create table public.baky_attendance (
  id uuid primary key default gen_random_uuid(),
  staff_number text not null references baky_private.staff(staff_number),
  attendance_date date not null,
  present boolean not null default true,
  scheduled_hours numeric(5,2) not null default 3.5,
  late_minutes integer not null default 0 check (late_minutes >= 0),
  closing_minutes integer not null default 0 check (closing_minutes >= 0),
  base_pay integer not null default 15000 check (base_pay >= 0),
  salary integer not null default 15000 check (salary >= 0),
  created_at timestamptz not null default now(),
  unique (staff_number, attendance_date)
);
alter table public.baky_attendance enable row level security;
revoke all on public.baky_attendance from public, anon, authenticated;
grant select, insert, update on public.baky_attendance to authenticated;
create policy baky_admin_attendance on public.baky_attendance for all to authenticated using ((select baky_private.is_admin())) with check ((select baky_private.is_admin()));

create policy baky_admin_catalog_insert on public.baky_products for insert to authenticated with check ((select baky_private.is_admin()));
create policy baky_admin_catalog_update on public.baky_products for update to authenticated using ((select baky_private.is_admin())) with check ((select baky_private.is_admin()));
create policy baky_admin_catalog_delete on public.baky_products for delete to authenticated using ((select baky_private.is_admin()));
grant insert, update, delete on public.baky_products to authenticated;

commit;
