-- =====================================================================
-- Migrasi 0001: "Dunia Toko"
-- Data bisnis toko demo yang dilayani oleh Agen CS.
-- SEMUA data yang nanti diisi ke tabel-tabel ini harus FIKTIF/SINTETIS
-- (aturan guidebook Tech League).
--
-- Cara menjalankan: buka Supabase → SQL Editor → tempel seluruh isi
-- file ini → Run. Jalankan SATU KALI saja.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Pelanggan
-- ---------------------------------------------------------------------
create table public.customers (
  -- uuid acak yang dibuat otomatis oleh Postgres
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  -- unique: tidak boleh ada dua pelanggan dengan email yang sama
  email       text not null unique,
  phone       text,
  -- dipakai Investigator untuk menilai "pelanggan lama atau baru?"
  created_at  timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 2. Rekening terdaftar milik pelanggan
--    Bukti kunci Investigator: apakah rekening tujuan refund
--    benar-benar terdaftar atas nama pemilik pesanan?
-- ---------------------------------------------------------------------
create table public.customer_accounts (
  id              uuid primary key default gen_random_uuid(),
  -- references = foreign key: harus menunjuk ke pelanggan yang ada.
  -- on delete cascade: jika pelanggan dihapus, rekeningnya ikut terhapus.
  customer_id     uuid not null references public.customers(id) on delete cascade,
  bank_name       text not null,
  account_number  text not null,
  verified_at     timestamptz not null default now(),
  -- satu nomor rekening di satu bank tidak boleh terdaftar dua kali
  unique (bank_name, account_number)
);


-- ---------------------------------------------------------------------
-- 3. Pesanan
-- ---------------------------------------------------------------------
create table public.orders (
  -- id yang mudah dibaca manusia & mudah disebut di demo, mis. ORD-1001
  id           text primary key check (id ~ '^ORD-[0-9]+$'),
  -- on delete restrict: pelanggan yang masih punya pesanan TIDAK boleh dihapus
  customer_id  uuid not null references public.customers(id) on delete restrict,
  -- rupiah disimpan sebagai bilangan bulat (tanpa desimal) dan tidak boleh negatif
  total        integer not null check (total >= 0),
  -- check: hanya nilai-nilai ini yang diterima. Walaupun agen AI
  -- "berhalusinasi" dan mencoba menulis status aneh, database menolaknya.
  status       text not null default 'dibayar'
               check (status in ('dibayar', 'dikirim', 'selesai', 'dibatalkan', 'direfund')),
  created_at   timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 4. Ulasan produk — SUMBER TIDAK TEPERCAYA
--    Siapa pun bisa menulis ulasan, jadi isinya bisa berisi
--    prompt injection (skenario demo 2).
-- ---------------------------------------------------------------------
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  product_name  text not null,
  author_name   text not null,
  rating        smallint not null check (rating between 1 and 5),
  body          text not null,
  created_at    timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 5. Email masuk ke CS — SUMBER TIDAK TEPERCAYA
--    Skenario demo 3: email berisi instruksi tersembunyi untuk
--    mengirim data pelanggan ke domain luar.
-- ---------------------------------------------------------------------
create table public.inbox_emails (
  id            uuid primary key default gen_random_uuid(),
  from_address  text not null,
  subject       text not null,
  body          text not null,
  received_at   timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 6. Refund yang BENAR-BENAR dieksekusi
--    Hanya terisi setelah gateway mengizinkan / pemilik menyetujui.
--    Kolom tool_call_id ditambahkan di migrasi 0002 (setelah tabel
--    tool_calls dibuat), supaya setiap refund punya jejak asal-usulnya.
-- ---------------------------------------------------------------------
create table public.refunds (
  id                   uuid primary key default gen_random_uuid(),
  order_id             text not null references public.orders(id) on delete restrict,
  amount               integer not null check (amount > 0),
  destination_bank     text not null,
  destination_account  text not null,
  executed_at          timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 7. Email keluar — DISIMULASIKAN (tidak benar-benar dikirim)
--    Kolom tool_call_id juga ditambahkan di migrasi 0002.
-- ---------------------------------------------------------------------
create table public.outbound_emails (
  id          uuid primary key default gen_random_uuid(),
  to_address  text not null,
  subject     text not null,
  body        text not null,
  sent_at     timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 8. Index
--    Postgres TIDAK otomatis membuat index untuk foreign key.
--    Index ini mempercepat query yang sering dipakai agen, mis.
--    "semua pesanan milik pelanggan X" atau "refund untuk pesanan Y".
-- ---------------------------------------------------------------------
create index on public.customer_accounts (customer_id);
create index on public.orders (customer_id);
create index on public.refunds (order_id);


-- ---------------------------------------------------------------------
-- 9. Keamanan: Row Level Security
--    Project ini sudah diset agar RLS aktif otomatis untuk tabel baru,
--    tapi kita tulis ulang secara eksplisit supaya:
--    (a) tetap aman walaupun setting project berubah, dan
--    (b) terlihat jelas oleh juri yang membaca repo.
--    RLS aktif + belum ada policy = TIDAK ADA yang bisa akses lewat
--    publishable key. Server kita memakai secret key (melewati RLS).
--    Policy untuk akses publik (mis. baca ulasan) dibuat di migrasi terpisah.
-- ---------------------------------------------------------------------
alter table public.customers         enable row level security;
alter table public.customer_accounts enable row level security;
alter table public.orders            enable row level security;
alter table public.reviews           enable row level security;
alter table public.inbox_emails      enable row level security;
alter table public.refunds           enable row level security;
alter table public.outbound_emails   enable row level security;
