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
