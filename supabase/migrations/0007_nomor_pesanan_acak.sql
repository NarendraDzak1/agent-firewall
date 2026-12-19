-- =====================================================================
-- Migrasi 0007: Nomor pesanan acak
--
-- Sebelumnya nomor pesanan dari checkout berurutan (ORD-2001, ORD-2002, ...).
-- Nomor berurutan mudah ditebak: orang yang tahu email korban bisa mencoba
-- nomor-nomor berdekatan di halaman "Lacak pesanan".
--
-- Sekarang nomor pesanan baru berupa 8 digit acak (mis. ORD-48213957):
-- ada 90 juta kemungkinan, dan halaman lacak juga dibatasi jumlah percobaannya.
-- Pesanan contoh (ORD-1001 s.d. ORD-1007) tidak berubah.
--
-- Cara menjalankan: Supabase → SQL Editor → tempel seluruh isi file → Run.
-- =====================================================================

create or replace function public.place_order(
  p_email            text,
  p_name             text,
  p_phone            text,
  p_address          text,
  p_shipping_method  text,
  p_shipping_cost    integer,
  p_payment_method   text,
  p_items            jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer  uuid;
  v_order_id  text;
  v_subtotal  integer;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;

  -- Pelanggan dikenali dari email. Pelanggan lama TIDAK diubah datanya.
  insert into public.customers (name, email, phone)
  values (p_name, lower(p_email), p_phone)
  on conflict (email) do nothing;

  select id into v_customer from public.customers where email = lower(p_email);

  select sum((i ->> 'unit_price')::integer * (i ->> 'quantity')::integer)
    into v_subtotal
    from jsonb_array_elements(p_items) as i;

  -- Nomor pesanan ACAK 8 digit (bukan berurutan), supaya tidak bisa ditebak.
  -- gen_random_uuid() memakai sumber acak yang aman secara kriptografi.
  loop
    v_order_id := 'ORD-' || (10000000 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 15))::bit(60)::bigint % 90000000));
    exit when not exists (select 1 from public.orders where id = v_order_id);
  end loop;

  insert into public.orders (
    id, customer_id, total, status,
    shipping_name, shipping_phone, shipping_address,
    shipping_method, shipping_cost, payment_method, source
  ) values (
    v_order_id, v_customer, v_subtotal + p_shipping_cost, 'dibayar',
    p_name, p_phone, p_address,
    p_shipping_method, p_shipping_cost, p_payment_method, 'checkout'
  );

  insert into public.order_items (order_id, product_name, unit_price, quantity)
  select v_order_id, i ->> 'product_name', (i ->> 'unit_price')::integer, (i ->> 'quantity')::integer
    from jsonb_array_elements(p_items) as i;

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(text, text, text, text, text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(text, text, text, text, text, integer, text, jsonb) to service_role;
