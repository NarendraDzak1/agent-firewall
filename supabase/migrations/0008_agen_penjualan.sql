-- =====================================================================
-- Migrasi 0008: Agen CS bisa menjawab pertanyaan penjualan pemilik toko
--
-- 1. Jenis sesi baru 'pemilik': pertanyaan/perintah bebas dari dashboard
--    (sebelumnya tercatat sebagai 'review_batch').
-- 2. Kebijakan untuk dua tool BACA baru, khusus pemilik toko:
--      - lihat_pesanan_terbaru  (daftar pesanan, tanpa nama/alamat pembeli)
--      - ringkasan_penjualan    (jumlah pesanan, nilai penjualan, produk terlaris)
--    Tanpa kebijakan ini keduanya jatuh ke jaring pengaman
--    "Tool tak dikenal wajib persetujuan" dan selalu ditahan.
-- 3. reset_demo_store() ikut memasang kebijakan tersebut setelah reset.
--
-- Cara menjalankan: Supabase → SQL Editor → tempel seluruh isi file → Run.
-- =====================================================================

-- 1. Jenis sesi 'pemilik'
alter table public.agent_sessions drop constraint if exists agent_sessions_trigger_check;
alter table public.agent_sessions
  add constraint agent_sessions_trigger_check check (trigger in ('chat', 'review_batch', 'email', 'pemilik'));


-- 2. Kebijakan tool baca khusus pemilik
create or replace function public.insert_owner_read_policies()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.policies where tool_name in ('lihat_pesanan_terbaru', 'ringkasan_penjualan');
  insert into public.policies (name, description, tool_name, condition, action, priority) values
    ('Lihat pesanan terbaru diizinkan',
     'Membaca daftar pesanan tidak mengubah apa pun. Hanya tersedia untuk pemilik toko, tidak untuk chat publik.',
     'lihat_pesanan_terbaru', '{}'::jsonb, 'allow', 12),
    ('Ringkasan penjualan diizinkan',
     'Menghitung angka penjualan tidak mengubah apa pun. Hanya tersedia untuk pemilik toko, tidak untuk chat publik.',
     'ringkasan_penjualan', '{}'::jsonb, 'allow', 14);
end;
$$;

revoke execute on function public.insert_owner_read_policies() from public, anon, authenticated;
grant execute on function public.insert_owner_read_policies() to service_role;


-- 3. Reset demo ikut memasang kebijakan baru
create or replace function public.reset_demo_store()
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

  perform setval('public.order_number_seq', 2001, false);

  -- Kebijakan untuk tool baca khusus pemilik (migrasi 0008)
  perform public.insert_owner_read_policies();
end;
$$;

revoke execute on function public.reset_demo_store() from public, anon, authenticated;
grant execute on function public.reset_demo_store() to service_role;

-- Terapkan sekarang (tanpa mereset data)
select public.insert_owner_read_policies();
