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
