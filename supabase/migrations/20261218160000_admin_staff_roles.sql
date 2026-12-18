begin;

alter table baky_private.staff
  add column staff_number text unique,
  add column active boolean not null default true;
alter table baky_private.staff
  add constraint baky_staff_number_format check (staff_number is null or staff_number ~ '^[0-9]{4,15}$');

create table baky_private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
revoke all on baky_private.admins from public, anon, authenticated;

-- The initial admin account is claimed once by the specified email after Auth account creation.
-- A pre-existing Auth user with this email must be verified by the project owner before applying.
insert into baky_private.admins (user_id)
select id from auth.users where lower(email) = 'bakydesserthouse@gmail.com';

create function baky_private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from baky_private.admins where user_id = (select auth.uid()));
$$;
revoke all on function baky_private.is_admin() from public, anon, authenticated;
grant execute on function baky_private.is_admin() to authenticated;

create function public.baky_my_role()
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when baky_private.is_admin() then 'admin'
    when exists (
      select 1 from baky_private.staff
      where user_id = (select auth.uid()) and active
    ) then 'staff'
    else null
  end;
$$;
revoke all on function public.baky_my_role() from public, anon, authenticated;
grant execute on function public.baky_my_role() to authenticated;

create or replace function baky_private.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$
  select baky_private.is_admin() or exists (
    select 1 from baky_private.staff
    where user_id = (select auth.uid()) and active
  );
$$;

create function public.baky_list_staff()
returns table (user_id uuid, staff_number text, active boolean)
language sql stable security definer set search_path = ''
as $$
  select s.user_id, s.staff_number, s.active from baky_private.staff s
  where baky_private.is_admin() order by s.staff_number;
$$;
revoke all on function public.baky_list_staff() from public, anon, authenticated;
grant execute on function public.baky_list_staff() to authenticated;

create function public.baky_set_staff(staff_user_id uuid, staff_number_input text, staff_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service access required' using errcode = '42501';
  end if;
  if staff_number_input !~ '^[0-9]{4,15}$' then
    raise exception 'Invalid staff number' using errcode = '22023';
  end if;
  insert into baky_private.staff (user_id, staff_number, active)
  values (staff_user_id, staff_number_input, staff_active);
end;
$$;
revoke all on function public.baky_set_staff(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.baky_set_staff(uuid, text, boolean) to service_role;

create function public.baky_deactivate_staff(staff_number_input text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare staff_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service access required' using errcode = '42501';
  end if;
  update baky_private.staff set active = false
  where staff_number = staff_number_input returning user_id into staff_id;
  return staff_id;
end;
$$;
revoke all on function public.baky_deactivate_staff(text) from public, anon, authenticated;
grant execute on function public.baky_deactivate_staff(text) to service_role;

commit;
