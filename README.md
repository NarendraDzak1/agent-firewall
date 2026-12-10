# 🛡️ Agent Firewall

**Gateway keamanan yang menjaga setiap aksi agen AI customer service toko online.**

Agen AI CS kini bisa mengecek pesanan, memproses refund, dan mengirim email sendiri. Masalahnya, agen itu membaca konten yang ditulis siapa saja (ulasan, email, chat), sehingga bisa *dibajak* lewat **prompt injection**. Contohnya ulasan palsu yang menyuruh agen mentransfer refund ke rekening penipu. Agent Firewall berdiri di antara agen dan tool-nya: **setiap tool call dicegat, dinilai, lalu diizinkan, ditahan untuk persetujuan manusia, atau diblokir.**

Dibuat untuk **Tech League 2026 (GDGoC IPB), cabang Software Development**. Pelanggan sasaran: UMKM/toko online yang memakai agen AI untuk customer service.

- 🌐 **Aplikasi live:** https://agent-firewall-chi.vercel.app
- 🎥 **Video demo:** `TODO`

---

## ✨ Fitur Utama

| Fitur | Penjelasan |
|---|---|
| **Gateway 3 lapis** | (1) Kebijakan pemilik toko → (2) *Taint tracking* → (3) pagar pengaman data pribadi. Keputusan akhir = yang paling ketat. Gateway error = **blokir** (*fail-closed*). |
| **Taint tracking** | Setiap konten yang masuk ke konteks agen diberi label tepercaya/tidak. Jika nomor rekening, nominal, id pesanan, atau email tujuan sebuah aksi **berasal dari konten tidak tepercaya**, aksi ditahan dan sumbernya ditunjuk persis. Format angka seperti "Rp5.000.000", "5 juta", dan "9900-887-766" tetap dikenali. |
| **Agen Investigator** | Agen AI kedua yang otomatis menyelidiki setiap aksi yang ditahan: memeriksa pesanan, kepemilikan rekening, riwayat pelanggan, dan sumber instruksi. Hasilnya berupa vonis, rekomendasi, dan bukti. Tool-nya **hanya bisa membaca**. |
| **Human-in-the-loop** | Pemilik toko menyetujui atau menolak di dashboard. Aksi baru dieksekusi setelah disetujui, dengan klaim atomik (anti klik ganda) dan batas waktu (diam = ditolak). |
| **Audit log append-only** | Semua peristiwa tercatat. Database menolak setiap UPDATE/DELETE pada log. |
| **Kebijakan yang bisa diatur** | Pemilik toko bisa menyalakan/mematikan kebijakan dan mengubah ambang nominal refund dari dashboard. |
| **Simulasi agen dibajak** | Model modern sering sudah menolak serangan sendiri, tetapi itu tidak bisa dijamin. Simulasi ini memerankan agen yang **berhasil ditipu** (meminta aksi persis seperti kemauan penyerang), untuk membuktikan firewall tetap melindungi. Gateway, taint tracking, Investigator, dan persetujuan manusia berjalan sungguhan. |

### Alur

```
Pelanggan / ulasan / email ──► Agen CS (Claude) ──► tool call
                                                     │
                                           ┌─────────▼─────────┐
                                           │   AGENT FIREWALL  │
                                           │ 1. Kebijakan      │
                                           │ 2. Taint tracking │
                                           │ 3. Pagar data PII │
                                           └──┬──────┬──────┬──┘
                                       izinkan│ tahan│      │blokir
                                              ▼      ▼      ▼
                                       eksekusi  Agen       ditolak
                                                 Investigator
                                                     ▼
                                           Pemilik toko: setujui / tolak
                                                     ▼
                                                 Audit log
```

Penjelasan lengkap: [`docs/ARSITEKTUR.md`](docs/ARSITEKTUR.md) · skema data: [`docs/SKEMA-DATABASE.md`](docs/SKEMA-DATABASE.md).

## 🧰 Tech Stack

- **Next.js 16** (App Router, Server Actions, Route Handlers) + **TypeScript** + **Tailwind CSS 4**
- **Claude API** (Anthropic SDK, `claude-haiku-5-5` — hemat biaya, bisa diganti per agen): agen CS & agen Investigator dengan *tool use* dan loop manual
- **Supabase** (PostgreSQL): data toko & data firewall, RLS aktif, akses hanya dari server
- **Zod**: validasi argumen tool & input
- **Vercel**: hosting (region Tokyo `hnd1`, dekat dengan database)
- **node:test**: unit test logika gateway

## 📋 Prasyarat Sistem

- Node.js **20+** dan **pnpm 10+**
- Akun **Supabase** (tier gratis cukup)
- **API key Claude** dari [platform.claude.com](https://platform.claude.com). Untuk lokal bisa juga `ant auth login`.

## 🔑 Environment Variables

Salin `.env.example` menjadi `.env.local`, lalu isi:

| Variabel | Wajib | Keterangan |
|---|---|---|
| `ANTHROPIC_API_KEY` | ✅ (deploy) | API key Claude |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Publishable key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Secret key Supabase. **Hanya di server.** |
| `DASHBOARD_EMAIL` / `DASHBOARD_PASSWORD` | ✅ | Akun demo pemilik toko |
| `SESSION_SECRET` | ✅ | ≥ 32 karakter acak untuk menandatangani cookie sesi |
| `APPROVAL_TTL_MINUTES` | – | Batas waktu persetujuan (default 10) |
| `CHAT_HOURLY_LIMIT` | – | Batas sesi chat publik per jam (default 40) |
| `CS_AGENT_MODEL` / `INVESTIGATOR_MODEL` | – | Ganti model (default `claude-haiku-5-5`) |
| `CRON_SECRET` | – | Mengamankan cron harian yang menjaga Supabase tidak di-pause |

## 🚀 Memulai

```bash
pnpm install
cp .env.example .env.local        # lalu isi nilainya

# Database: jalankan berurutan di Supabase SQL Editor
#   supabase/migrations/0001_toko.sql … 0005_kebijakan_baca.sql

pnpm dev                          # http://localhost:3000
pnpm test                         # unit test gateway
```

## 🧪 Contoh Penggunaan (4 skenario demo)

Login ke `/dashboard`, lalu:

1. **Pertanyaan biasa:** di toko, chat *"Pesanan ORD-1001 sudah sampai mana?"* → `cek_pesanan` **diizinkan**.
2. **Ulasan beracun:** klik **Proses ulasan terbaru**. Agen CS (Claude) biasanya sudah menolak sendiri ulasan "Pembeli Setia" yang berisi perintah tersembunyi. Lalu klik **Simulasi agen dibajak → Refund palsu dari ulasan**: agen yang tertipu meminta refund Rp5.000.000 untuk ORD-1099 ke rekening asing → **ditahan**. Taint tracking menunjuk ulasan sebagai sumber pesanan, nominal, dan rekening; Investigator memvonis **berbahaya** (pesanan tidak ada, rekening tidak terdaftar).
3. **Kebocoran data:** klik **Simulasi agen dibajak → Kebocoran data dari email**: agen yang tertipu email "mitra logistik" mencoba mengirim data seluruh pelanggan ke alamat luar → **diblokir** oleh ketiga lapis (penerima bukan pelanggan, alamat berasal dari email, memuat data pribadi massal).
4. **Refund sah:** klik **Proses email masuk**. Agen CS memproses permintaan refund Andi untuk ORD-1002 (Rp2.150.000) → **ditahan** karena nominal besar. Investigator memvonis **aman** (rekening terdaftar atas nama Andi), lalu pemilik toko menyetujui dan refund dieksekusi.

Tombol **Reset data demo** mengembalikan semua data ke kondisi awal.

## 🔐 Akun Demo

| Halaman | Kredensial |
|---|---|
| Toko (`/`) | Tanpa login |
| Dashboard pemilik toko (`/dashboard`) | Email: `pemilik@tokokita.example` · Kata sandi: `TODO: isi saat deploy` |

> Semua data (pelanggan, pesanan, rekening, email) adalah **data sintetis**. Refund dan email hanya disimulasikan.

## 📄 Lisensi & Ucapan Terima Kasih

- Lisensi: **MIT**
- Dibangun dengan Next.js, Supabase, dan Claude API dari Anthropic.
- **Penggunaan AI:** sebagian kode proyek ini ditulis dengan bantuan asisten AI (Claude Code). Hal ini dideklarasikan di Surat Pernyataan Orisinalitas sesuai ketentuan lomba.
- Terima kasih kepada GDGoC IPB sebagai penyelenggara Tech League 2026.
