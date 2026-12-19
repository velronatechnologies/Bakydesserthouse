-- Baky Dessert House setup for a fresh Supabase project.
-- Run once in SQL Editor after creating the admin Auth user.
-- Combines the repository migrations in filename order.

-- 20261218150000_create_baky_pos.sql
begin;

create schema baky_private;
revoke all on schema baky_private from public, anon, authenticated;
grant usage on schema baky_private to authenticated;

create table baky_private.staff (
    user_id uuid primary key references auth.users (id) on delete cascade
);
revoke all on baky_private.staff from public, anon, authenticated;

create function baky_private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from baky_private.staff where user_id = (select auth.uid())
    );
$$;

revoke all on function baky_private.is_staff() from public, anon, authenticated;
grant execute on function baky_private.is_staff() to authenticated;

create table public.baky_products (
    id text primary key check (length(id) between 1 and 64),
    name text not null check (length(trim(name)) between 1 and 120),
    category text not null check (length(trim(category)) between 1 and 50),
    price integer not null check (price between 1 and 100000000),
    photo integer check (photo between 0 and 5),
    position integer not null default 0,
    active boolean not null default true
);

create table public.baky_orders (
    id uuid primary key,
    created_at timestamptz not null default now(),
    sale_date date not null,
    payment text not null check (payment in ('Cash', 'Card', 'Other')),
    items jsonb not null check (jsonb_typeof(items) = 'array'),
    total bigint not null check (total > 0),
    created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create table public.baky_expenses (
    id uuid primary key,
    created_at timestamptz not null default now(),
    expense_date date not null,
    description text not null check (length(trim(description)) between 1 and 120),
    category text not null check (category in ('Ingredients', 'Packaging', 'Transport', 'Utilities', 'Other')),
    amount integer not null check (amount between 1 and 100000000),
    created_by uuid default auth.uid() references auth.users (id) on delete set null
);

alter table public.baky_products enable row level security;
alter table public.baky_orders enable row level security;
alter table public.baky_expenses enable row level security;

revoke all on public.baky_products, public.baky_orders, public.baky_expenses from public, anon, authenticated;
grant select on public.baky_products, public.baky_orders, public.baky_expenses to authenticated;
grant insert (id, expense_date, description, category, amount) on public.baky_expenses to authenticated;

create policy baky_staff_read_products on public.baky_products
    for select to authenticated using ((select baky_private.is_staff()));
create policy baky_staff_read_orders on public.baky_orders
    for select to authenticated using ((select baky_private.is_staff()));
create policy baky_staff_read_expenses on public.baky_expenses
    for select to authenticated using ((select baky_private.is_staff()));
create policy baky_staff_create_expenses on public.baky_expenses
    for insert to authenticated with check (
        (select baky_private.is_staff()) and created_by = (select auth.uid())
    );

create function public.baky_record_order(
    order_id uuid,
    method text,
    cart jsonb,
    sale_date date
)
returns public.baky_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
    existing_order public.baky_orders;
    cart_items jsonb;
    requested_count integer;
    valid_count integer;
    distinct_count integer;
    computed_total bigint;
begin
    if not baky_private.is_staff() then
        raise exception 'Staff access required' using errcode = '42501';
    end if;

    if order_id is null or sale_date is null or method is null
        or method not in ('Cash', 'Card', 'Other')
        or jsonb_typeof(cart) is distinct from 'array' then
        raise exception 'Invalid order details' using errcode = '22023';
    end if;

    requested_count := jsonb_array_length(cart);
    if requested_count not between 1 and 100 then
        raise exception 'An order must have between 1 and 100 lines' using errcode = '22023';
    end if;

    -- Serialize retries for the same order so a timeout cannot create a second sale.
    perform pg_advisory_xact_lock(hashtextextended(order_id::text, 0));
    select * into existing_order from public.baky_orders where id = order_id;
    if found then
        if existing_order.created_by is distinct from auth.uid() then
            raise exception 'Order ID is already in use' using errcode = '42501';
        end if;
        return existing_order;
    end if;

    -- Build an immutable receipt from the current catalog and reject stale prices.
    select jsonb_agg(jsonb_build_object(
            'id', product.id,
            'name', product.name,
            'category', product.category,
            'photo', product.photo,
            'quantity', line.quantity,
            'price', product.price
        ) order by product.position, product.id),
        count(*)::integer,
        count(distinct product.id)::integer,
        sum(product.price::bigint * line.quantity)
    into cart_items, valid_count, distinct_count, computed_total
    from jsonb_to_recordset(cart) as line (id text, quantity integer, price integer)
    join public.baky_products product on product.id = line.id
    where product.active and line.quantity between 1 and 99 and product.price = line.price;

    if valid_count <> requested_count or distinct_count <> requested_count then
        raise exception 'The cart has invalid items or prices have changed. Reload the menu and try again.'
            using errcode = '22023';
    end if;

    insert into public.baky_orders (id, sale_date, payment, items, total)
    values (order_id, sale_date, method, cart_items, computed_total)
    returning * into existing_order;

    return existing_order;
end;
$$;

revoke all on function public.baky_record_order(uuid, text, jsonb, date) from public, anon, authenticated;
grant execute on function public.baky_record_order(uuid, text, jsonb, date) to authenticated;

insert into public.baky_products (id, name, category, price, photo, position) values
    ('cookie', 'Chocolate Chip Cookie', 'Cookies', 350, 0, 1),
    ('cheesecake', 'Strawberry Cheesecake', 'Cakes', 650, 1, 2),
    ('brownie', 'Fudge Brownie', 'Brownies', 450, 2, 3),
    ('matcha', 'Strawberry Matcha', 'Drinks', 600, 3, 4),
    ('latte', 'Iced Caramel Latte', 'Drinks', 550, 4, 5),
    ('cupcake', 'Vanilla Cupcake', 'Cakes', 400, 5, 6);

commit;

-- 20261218160000_admin_staff_roles.sql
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

-- 20261218170000_attendance_and_admin_catalog.sql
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

-- 20261218180000_payment_and_expense_details.sql
begin;

alter table public.baky_orders add column if not exists payment_details jsonb;
alter table public.baky_orders drop constraint if exists baky_orders_payment_check;
alter table public.baky_orders add constraint baky_orders_payment_check check (payment in ('PhonePe', 'Cash', 'Online', 'Split'));
alter table public.baky_expenses add column if not exists paid_by text not null default 'Dhaarun';
alter table public.baky_expenses add constraint baky_expenses_paid_by_check check (paid_by in ('Dhaarun', 'Aravinth'));
grant insert (id, expense_date, description, category, paid_by, amount) on public.baky_expenses to authenticated;

drop function if exists public.baky_record_order(uuid, text, jsonb, date);
create function public.baky_record_order(order_id uuid, method text, cart jsonb, sale_date date, details jsonb default null)
returns public.baky_orders language plpgsql security definer set search_path = '' as $$
declare existing_order public.baky_orders; cart_items jsonb; requested_count integer; valid_count integer; distinct_count integer; computed_total bigint;
begin
 if not baky_private.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
 if order_id is null or sale_date is null or method not in ('PhonePe','Cash','Online','Split') or jsonb_typeof(cart) is distinct from 'array' then raise exception 'Invalid order details' using errcode = '22023'; end if;
 requested_count := jsonb_array_length(cart); if requested_count not between 1 and 100 then raise exception 'Invalid cart' using errcode = '22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(order_id::text, 0)); select * into existing_order from public.baky_orders where id = order_id; if found then return existing_order; end if;
 select jsonb_agg(jsonb_build_object('id', product.id, 'name', product.name, 'category', product.category, 'photo', product.photo, 'quantity', line.quantity, 'price', product.price) order by product.position, product.id), count(*)::integer, count(distinct product.id)::integer, sum(product.price::bigint * line.quantity) into cart_items, valid_count, distinct_count, computed_total from jsonb_to_recordset(cart) as line (id text, quantity integer, price integer) join public.baky_products product on product.id = line.id where product.active and line.quantity between 1 and 99 and product.price = line.price;
 if valid_count <> requested_count or distinct_count <> requested_count then raise exception 'Cart changed. Reload the menu.' using errcode = '22023'; end if;
 if method = 'Split' and (details is null or coalesce((details->>'cash')::numeric, 0) + coalesce((details->>'online')::numeric, 0) <> computed_total) then raise exception 'Split amounts must equal the order total' using errcode = '22023'; end if;
 insert into public.baky_orders (id, sale_date, payment, payment_details, items, total) values (order_id, sale_date, method, details, cart_items, computed_total) returning * into existing_order; return existing_order;
end; $$;
revoke all on function public.baky_record_order(uuid,text,jsonb,date,jsonb) from public, anon, authenticated;
grant execute on function public.baky_record_order(uuid,text,jsonb,date,jsonb) to authenticated;

create function public.baky_clear_menu()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not baky_private.is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  delete from public.baky_products;
end; $$;
revoke all on function public.baky_clear_menu() from public, anon, authenticated;
grant execute on function public.baky_clear_menu() to authenticated;

commit;

-- 20261218190000_clear_existing_menu.sql
begin;
delete from public.baky_products;
commit;

-- 20261219110000_expense_categories.sql
begin;
alter table public.baky_expenses
  drop constraint if exists baky_expenses_category_check;
alter table public.baky_expenses
  add constraint baky_expenses_category_check
  check (category in ('Fuel', 'Ice cream & Milk', 'Ice Cream', 'Milk', 'Water', 'Oil', 'Viveha'))
  not valid;
commit;

-- 20261219120000_rename_expense_payer.sql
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

