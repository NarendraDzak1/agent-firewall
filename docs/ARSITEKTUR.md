# Arsitektur Agent Firewall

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
| `src/app/(toko)` | Halaman toko demo `/`: produk, ulasan, form ulasan publik |
| `src/components/chat-widget.tsx` | Chat CS di halaman toko (memanggil `POST /api/cs`) |
| `src/app/login`, `src/lib/auth/session.ts` | Login pemilik toko: akun demo dari env, cookie httpOnly bertanda tangan HMAC |
| `src/app/dashboard` | Ringkasan + persetujuan, kebijakan, audit log, reset demo (server actions di `actions.ts`) |
| `src/app/api/cs` | Menjalankan satu sesi Agen CS; aksi yang ditahan diselidiki lewat `after()` |
| `src/app/api/simulasi` | Simulasi agen dibajak (khusus pemilik toko) |
| `src/app/api/investigations/[toolCallId]` | Jalankan ulang investigasi |
| `src/app/api/cron/keepalive` | Cron harian Vercel agar Supabase gratis tidak di-pause |
| `src/lib/agents/cs` | Agen CS: prompt, definisi & eksekutor tool, loop manual Claude |
| `src/lib/agents/investigator` | Agen Investigator: tool baca-saja + laporan vonis |
| `src/lib/firewall` | `gateway.ts`, `policy.ts`, `taint.ts`, `approvals.ts`, `simulate.ts`, `rate-limit.ts`, `records.ts` |
| `src/lib/ai/claude.ts` | Klien Claude bersama, model default `claude-haiku-5-5` |
| `src/lib/db/server.ts` | Klien Supabase khusus server (secret key) |
| `supabase/migrations` | Skema, data demo sintetis, kebijakan awal |
| `tests/firewall.test.ts` | Unit test kebijakan & taint tracking (`pnpm test`) |

## Gateway: 3 lapis penilaian (`src/lib/firewall/gateway.ts`)

1. **Kebijakan** (tabel `policies`): kebijakan pertama yang cocok menurut prioritas menentukan keputusan dasar. Tool tanpa kebijakan yang cocok → ditahan.
2. **Taint tracking** (`taint.ts`): untuk tool aksi, nilai argumen (rekening, nominal, id pesanan, email tujuan) yang muncul di konten TIDAK tepercaya dan tidak ada di sumber tepercaya → minimal "minta persetujuan", dengan sumber yang ditunjuk persis.
3. **Pagar pengaman bawaan**: email yang memuat ≥ 2 data pribadi pelanggan → blokir (indikasi kebocoran massal, UU PDP).

Keputusan akhir = yang paling ketat. Gateway error → blokir (fail-closed).

## Siapa boleh memakai tool apa

| Sumber sesi | Tool tersedia |
|---|---|
| Chat publik (pengunjung anonim) | `cek_pesanan` (tanpa nama pemilik), `proses_refund`. Tool lain ditolak di kode, bukan hanya disembunyikan dari model. |
| Perintah pemilik toko (dashboard, wajib login) | Semua tool Agen CS |

Chat publik dan form ulasan dibatasi per IP (di memori) dan per jam (dihitung dari database) agar kuota API tidak dihabiskan orang lain.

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
