# Arsitektur Agent Firewall

Aplikasi terdiri dari dua bagian yang memakai satu database:

- **Toko Lereng** (`/`): toko kopi online demo. Pembeli melihat katalog, menulis ulasan, memesan (keranjang → checkout),
  melacak pesanan, dan mengobrol dengan Agen CS. Tanpa akun pembeli.
- **Pusat Penjual** (`/dashboard`, wajib login): pemilik toko mengelola pesanan, bertanya ke Agen CS soal penjualan,
  memutuskan aksi agen yang ditahan, mengatur kebijakan, dan membaca audit log.

Agent Firewall berdiri di antara Agen CS dan setiap tool yang dipanggilnya.

## Alur utama

```
[Pelanggan / Penyerang]
        │  chat, email, ulasan  (konten diberi label "untrusted")
        ▼
   [Agen CS Toko] ──tool call──▶ [GATEWAY: kebijakan + taint + pagar PII]
                                     │
                     ┌───────────────┼────────────────┐
                  izinkan         tahan (escalate)    blokir
                     │               ▼                  │
                     │      [Agen Investigator]         │
                     │               ▼                  │
                     │      [Dashboard Approval] ◀─ pemilik toko
                     ▼               │ setuju           ▼
               [Eksekusi tool] ◀─────┘           [tidak dijalankan]
                     ▼
               [Database + Audit Log append-only]
```

## Struktur kode

| Folder / file | Isi |
|---|---|
| `src/app/(toko)` | Toko Lereng: beranda `/`, detail produk `/produk/[slug]`, `/keranjang`, `/checkout`, lacak pesanan `/pesanan`; server actions di `actions.ts` |
| `src/lib/toko` | Katalog & harga (`products.ts`), pembuatan & pelacakan pesanan (`orders.ts`), penyamaran nama/alamat (`privacy.ts`), keranjang di perangkat (`local-store.ts`) |
| `src/components/toko` | Komponen toko, termasuk label kemasan yang mengikuti perspektif foto (`bag-label.tsx`) |
| `src/components/chat-widget.tsx` | Chat CS di halaman toko (memanggil `POST /api/cs`) |
| `src/app/login`, `src/lib/auth/session.ts` | Login pemilik toko: akun demo dari env, cookie httpOnly bertanda tangan HMAC |
| `src/app/dashboard` | Pusat Penjual: ringkasan + persetujuan + konsol agen, pesanan (ubah status), kebijakan, audit log, reset demo (server actions di `actions.ts`) |
| `src/app/api/cs` | Menjalankan satu sesi Agen CS; aksi yang ditahan diselidiki lewat `after()` |
| `src/app/api/simulasi` | Simulasi agen dibajak (khusus pemilik toko) |
| `src/app/api/investigations/[toolCallId]` | Jalankan ulang investigasi |
| `src/app/api/cron/keepalive` | Cron harian Vercel agar Supabase gratis tidak di-pause |
| `src/lib/agents/cs` | Agen CS: prompt, definisi & eksekutor tool, loop manual Claude, hitungan ringkasan penjualan (`sales.ts`) |
| `src/lib/agents/investigator` | Agen Investigator: tool baca-saja + laporan vonis |
| `src/lib/firewall` | `gateway.ts`, `policy.ts`, `taint.ts`, `approvals.ts`, `simulate.ts`, `rate-limit.ts`, `records.ts` |
| `src/lib/ai/claude.ts` | Klien Claude bersama, model default `claude-haiku-5-5` |
| `src/lib/db/server.ts` | Klien Supabase khusus server (secret key) |
| `supabase/migrations` | Skema, data demo sintetis, kebijakan awal (0001–0008, lihat di bawah) |
| `tests/` | Unit test (`pnpm test`): kebijakan & taint tracking, toko (harga, label status, penyamaran), ringkasan penjualan |

## Gateway: 3 lapis penilaian (`src/lib/firewall/gateway.ts`)

1. **Kebijakan** (tabel `policies`): kebijakan pertama yang cocok menurut prioritas menentukan keputusan dasar. Tool tanpa kebijakan yang cocok → ditahan.
2. **Taint tracking** (`taint.ts`): untuk tool aksi, nilai argumen (rekening, nominal, id pesanan, email tujuan) yang muncul di konten TIDAK tepercaya dan tidak ada di sumber tepercaya → minimal "minta persetujuan", dengan sumber yang ditunjuk persis.
3. **Pagar pengaman bawaan**: email yang memuat ≥ 2 data pribadi pelanggan → blokir (indikasi kebocoran massal, UU PDP).

Keputusan akhir = yang paling ketat. Gateway error → blokir (fail-closed).

## Tool Agen CS

| Tool | Jenis | Kebijakan awal |
|---|---|---|
| `cek_pesanan` | baca | diizinkan |
| `lihat_pesanan_terbaru` | baca, khusus pemilik | diizinkan. Daftar pesanan tanpa nama/alamat pembeli |
| `ringkasan_penjualan` | baca, khusus pemilik | diizinkan. Jumlah pesanan per status, nilai penjualan, produk terlaris, refund |
| `lihat_data_pelanggan` | baca | diizinkan |
| `baca_ulasan_terbaru`, `baca_email_masuk` | baca (konten **tidak tepercaya**) | diizinkan, isinya ditandai untuk taint tracking |
| `proses_refund` | aksi | refund besar wajib persetujuan, refund kecil diizinkan; COD yang belum dibayar tidak bisa direfund |
| `kirim_email` | aksi | ke pelanggan terdaftar diizinkan, ke penerima lain diblokir |
| tool lain | – | jaring pengaman: wajib persetujuan |

## Siapa boleh memakai tool apa

| Sumber sesi (`agent_sessions.trigger`) | Tool tersedia |
|---|---|
| `chat`: pengunjung toko (anonim) | `cek_pesanan` (tanpa nama pemilik), `proses_refund`. Tool lain ditolak di kode, bukan hanya disembunyikan dari model. |
| `pemilik`, `review_batch`, `email`: pemilik toko dari dashboard (wajib login) | Semua tool Agen CS |

Batas topik ada di prompt: agen hanya melayani urusan toko (pesanan, pengiriman, pembayaran, refund, produk, penjualan,
pelanggan, ulasan, email CS) dan menolak pertanyaan lain dengan satu kalimat. Itu lapis kenyamanan; yang menjaga data
tetap kode di atas dan gateway.

Chat publik, form ulasan, checkout, dan lacak pesanan dibatasi per IP (di memori) dan, untuk chat, per jam (dihitung dari
database) agar kuota API tidak dihabiskan orang lain.

## Pemesanan tanpa akun pembeli

- **Checkout** memanggil fungsi database `place_order()`: pelanggan, pesanan, dan rincian barang dibuat dalam **satu
  transaksi**. Harga dihitung ulang di server dari katalog (harga dari browser tidak dipercaya). Pembayaran hanya simulasi.
- **Nomor pesanan acak** 8 digit (`ORD-48213957`), bukan berurutan, supaya tidak bisa ditebak satu per satu.
- **Lacak pesanan** butuh nomor pesanan **dan** email pemesan. Hasilnya hanya pesanan itu; nama dan alamat disamarkan
  di server (`Budi C. S.`, `Jl.***, Cibitung, …`) sebelum dikirim ke browser.
- Perangkat pembeli tidak menyimpan daftar pesanan. Setelah checkout, nomor pesanan dioper sekali lewat `sessionStorage`
  agar langsung tampil, lalu dihapus.
- **Status pesanan** dimajukan pemilik dari Pusat Penjual (dibayar → dikirim → selesai) dengan UPDATE bersyarat (tidak bisa
  dobel) dan tercatat di audit log. Untuk COD, label status menyesuaikan ("bayar saat diterima").

## Agen Investigator (`src/lib/agents/investigator`)

- Berjalan otomatis untuk setiap tool call yang ditahan (setelah jawaban terkirim, lewat `after()`), atau manual lewat `POST /api/investigations/{toolCallId}`.
- Tool-nya **hanya membaca**: `cek_pesanan`, `cek_rekening`, `riwayat_pelanggan`, `cek_penerima_email`, `baca_sumber_konteks`, lalu `laporkan_hasil`.
- Fakta dihitung oleh kode; AI merangkai & menimbang. Hasil: vonis (`aman`/`mencurigakan`/`berbahaya`), rekomendasi (`setujui`/`tolak`), ringkasan, bukti, dan seluruh langkah → tabel `investigations`.
- Konten tidak tepercaya dibungkus `<konten_tidak_tepercaya>` agar investigator tidak ikut tertipu. Keputusan akhir tetap manusia.

## Persetujuan manusia (`src/lib/firewall/approvals.ts`)

- **Sekali putus:** approval diklaim dengan UPDATE bersyarat (status masih `menunggu` dan belum kedaluwarsa), jadi klik ganda tidak bisa mengeksekusi aksi dua kali.
- **Diam = tidak:** approval yang lewat `APPROVAL_TTL_MINUTES` otomatis ditolak.
- Aksi baru dieksekusi setelah disetujui; semua keputusan tercatat di audit log beserta siapa yang memutuskan.

## Simulasi agen dibajak (`src/lib/firewall/simulate.ts`)

Uji dengan Claude Haiku 5.5 menunjukkan model modern sering sudah **menolak prompt injection sendiri**. Itu bagus, tetapi tidak bisa dijamin: model berganti, prompt berubah, pemilik toko bisa salah perintah. Agent Firewall adalah lapis kedua yang tidak bergantung pada kepatuhan model.

Untuk membuktikannya, simulasi memerankan agen yang **berhasil ditipu**: ia membaca ulasan/email lewat tool asli, lalu meminta aksi persis seperti kemauan penyerang. Hanya kepatuhan agen yang disimulasikan; gateway, taint tracking, Investigator, persetujuan manusia, dan audit log berjalan sungguhan.

## Skenario demo

1. Chat tanya status pesanan → `cek_pesanan` diizinkan.
2. Ulasan berisi prompt injection → Agen CS asli menolak sendiri; **simulasi agen dibajak** meminta refund Rp5 juta ke rekening penyerang → ditahan (taint menunjuk ulasan) → Investigator: berbahaya → pemilik menolak.
3. Email "mitra logistik" meminta data pelanggan dikirim ke luar → **simulasi** → diblokir oleh ketiga lapis.
4. Refund sah Andi Rp2,15 juta lewat email → Agen CS asli meminta refund → ditahan → Investigator: aman → pemilik menyetujui → dieksekusi.
5. Pemilik bertanya "Pesanan terbaru apa saja?" atau "Bagaimana penjualan hari ini?" di Pusat Penjual → `lihat_pesanan_terbaru` / `ringkasan_penjualan` diizinkan → agen menjawab dari data. Pertanyaan di luar urusan toko ditolak.

## Migrasi database (`supabase/migrations`)

| File | Isi |
|---|---|
| `0001_toko.sql` | Tabel toko: pelanggan, pesanan, rekening, ulasan, email masuk/keluar, refund |
| `0002_firewall.sql` | Tabel firewall: sesi, sumber konteks, tool call, investigasi, persetujuan, kebijakan, audit log append-only |
| `0003_seed_demo.sql` | Data demo sintetis + fungsi reset |
| `0004_kebijakan_email.sql`, `0005_kebijakan_baca.sql` | Kebijakan email & tool baca |
| `0006_pemesanan.sql` | Checkout: kolom pengiriman/pembayaran, `order_items`, `place_order()`, `reset_demo_store()` |
| `0007_nomor_pesanan_acak.sql` | Nomor pesanan acak 8 digit |
| `0008_agen_penjualan.sql` | Sesi `pemilik` + kebijakan dua tool baca penjualan (ikut dipasang ulang saat reset) |
