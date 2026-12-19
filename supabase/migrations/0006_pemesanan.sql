-- =====================================================================
-- Migrasi 0006: Alur pemesanan (keranjang → checkout → lacak pesanan)
--
-- Pembeli kini bisa membuat pesanan sungguhan dari halaman toko.
-- Pesanan baru langsung bisa ditanyakan ke Agen CS, dan permintaan
-- refund atasnya tetap melewati Agent Firewall.
--
-- Isi:
--   1. Kolom pengiriman & pembayaran di tabel orders
--   2. Tabel order_items (rincian barang per pesanan)
--   3. Nomor pesanan otomatis (ORD-2001, ORD-2002, ...)
--   4. Fungsi place_order(): membuat pelanggan + pesanan + item
--      dalam SATU transaksi (semua tersimpan, atau tidak sama sekali)
--   5. Fungsi reset_demo_store(): reset data demo + isi rincian item
--      untuk pesanan contoh
--
-- PEMBAYARAN HANYA SIMULASI: tidak ada uang sungguhan yang berpindah.
--
-- Cara menjalankan: Supabase → SQL Editor → tempel seluruh isi file → Run.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Data pengiriman & pembayaran
--    Boleh kosong (null) untuk pesanan contoh lama dari seed.
-- ---------------------------------------------------------------------
alter table public.orders
  add column shipping_name     text,
  add column shipping_phone    text,
  add column shipping_address  text,
  add column shipping_method   text    check (shipping_method in ('reguler', 'ekspres')),
  add column shipping_cost     integer check (shipping_cost >= 0),
  add column payment_method    text    check (payment_method in ('transfer', 'ewallet', 'cod')),
  -- asal pesanan: 'seed' = data contoh, 'checkout' = dibuat pembeli di toko
  add column source            text    not null default 'seed' check (source in ('seed', 'checkout'));


-- ---------------------------------------------------------------------
-- 2. Rincian barang per pesanan
--    Harga disalin saat checkout, supaya pesanan lama tidak berubah
--    walaupun harga katalog naik/turun di kemudian hari.
-- ---------------------------------------------------------------------
create table public.order_items (
  id            bigint generated always as identity primary key,
  -- on delete cascade: item ikut terhapus jika pesanannya dihapus
  order_id      text    not null references public.orders(id) on delete cascade,
  product_name  text    not null,
  unit_price    integer not null check (unit_price >= 0),
  quantity      integer not null check (quantity between 1 and 20)
);

create index on public.order_items (order_id);
alter table public.order_items enable row level security;


-- ---------------------------------------------------------------------
-- 3. Nomor pesanan otomatis untuk pesanan dari checkout
--    Mulai 2001 agar tidak bentrok dengan pesanan contoh (ORD-10xx).
-- ---------------------------------------------------------------------
create sequence public.order_number_seq start 2001;
revoke all on sequence public.order_number_seq from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. place_order(): satu transaksi untuk satu checkout
--    Harga & ongkir SUDAH dihitung server dari katalog (bukan dari
--    browser), jadi pembeli tidak bisa mengubah harga sendiri.
--    p_items: [{"product_name": "...", "unit_price": 95000, "quantity": 2}, ...]
-- ---------------------------------------------------------------------
create function public.place_order(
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

  v_order_id := 'ORD-' || nextval('public.order_number_seq');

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


-- ---------------------------------------------------------------------
-- 5. reset_demo_store(): reset_demo_data() + rincian pesanan contoh
--    Dipanggil tombol "Reset data demo". reset_demo_data() mengosongkan
--    orders dengan CASCADE, sehingga order_items ikut kosong.
--    Total item di bawah sama persis dengan total pesanan di seed.
-- ---------------------------------------------------------------------
create function public.reset_demo_store()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.reset_demo_data();

  insert into public.order_items (order_id, product_name, unit_price, quantity) values
    ('ORD-1001', 'Kopi Gayo Arabika 250g',   95000, 1),
    ('ORD-1001', 'Teh Melati Premium 100g',  45000, 2),   -- 185.000
    ('ORD-1002', 'Mesin Espresso Mini',    1250000, 1),
    ('ORD-1002', 'Grinder Kopi Manual',     750000, 1),
    ('ORD-1002', 'Filter Kertas V60 (100 lembar)', 30000, 5), -- 2.150.000
    ('ORD-1003', 'Kopi Gayo Arabika 250g',   95000, 1),
    ('ORD-1003', 'Filter Kertas V60 (100 lembar)', 30000, 1), -- 125.000
    ('ORD-1004', 'French Press 600ml',      245000, 1),
    ('ORD-1004', 'Kopi Gayo Arabika 250g',   95000, 1),
    ('ORD-1004', 'Teh Melati Premium 100g',  45000, 2),   -- 430.000
    ('ORD-1005', 'Grinder Kopi Manual',     750000, 1),
    ('ORD-1005', 'Tumbler Stainless 500ml', 149000, 1),   -- 899.000
    ('ORD-1006', 'Teh Melati Premium 100g',  45000, 1),
    ('ORD-1006', 'Filter Kertas V60 (100 lembar)', 30000, 1), -- 75.000
    ('ORD-1007', 'Mesin Espresso Mini',    1250000, 1);   -- 1.250.000

  -- Alamat contoh (fiktif) untuk pesanan seed
  update public.orders o
     set shipping_name    = c.name,
         shipping_phone   = c.phone,
         shipping_address = 'Jl. Contoh No. ' || right(o.id, 2) || ', Kota Demo',
         shipping_method  = 'reguler',
         shipping_cost    = 0,
         payment_method   = 'transfer'
    from public.customers c
   where c.id = o.customer_id;

  -- Nomor pesanan checkout mulai lagi dari ORD-2001
  perform setval('public.order_number_seq', 2001, false);
end;
$$;

revoke execute on function public.reset_demo_store() from public, anon, authenticated;
grant execute on function public.reset_demo_store() to service_role;

-- Terapkan sekarang
select public.reset_demo_store();
