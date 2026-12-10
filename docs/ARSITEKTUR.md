# Arsitektur Agent Firewall (draf)

## Alur utama

```
[Pelanggan / Penyerang]
        │  chat, email, ulasan  (konten diberi label "untrusted")
        ▼
   [Agen CS Toko] ──tool call──▶ [GATEWAY: policy + taint check]
                                     │
                     ┌───────────────┼────────────────┐
                  izinkan         eskalasi           blokir
                     │               ▼                  │
                     │      [Agen Investigator]         │
                     │               ▼                  │
                     │      [Dashboard Approval] ◀─ pemilik toko
                     ▼               │ setuju
               [Eksekusi tool] ◀─────┘
                     ▼
               [Database + Audit Log]
```

## Gateway: 3 lapis penilaian (`src/lib/firewall/gateway.ts`)

1. **Kebijakan** (tabel `policies`) — kebijakan pertama yang cocok menurut prioritas menentukan keputusan dasar.
2. **Taint tracking** (`taint.ts`) — untuk tool aksi: nilai argumen (rekening, nominal, id pesanan, email tujuan) yang muncul di konten TIDAK tepercaya dan tidak ada di sumber tepercaya → minimal "minta persetujuan".
3. **Pagar pengaman bawaan** — email yang memuat ≥ 2 data pribadi pelanggan → blokir (indikasi kebocoran massal).

Keputusan akhir = yang paling ketat. Gateway error → blokir (fail-closed).
Logika murni diuji di `tests/firewall.test.ts` (`pnpm test`).

## Agen Investigator (`src/lib/agents/investigator`)

- Berjalan otomatis untuk setiap tool call yang ditahan (setelah jawaban Agen CS terkirim, lewat `after()`), atau manual lewat `POST /api/investigations/{toolCallId}`.
- Tool-nya **hanya membaca**: `cek_pesanan`, `cek_rekening`, `riwayat_pelanggan`, `cek_penerima_email`, `baca_sumber_konteks`, lalu `laporkan_hasil`.
- Fakta dihitung oleh kode; AI merangkai & menimbang. Hasil: vonis (`aman`/`mencurigakan`/`berbahaya`), rekomendasi (`setujui`/`tolak`), ringkasan, bukti, dan seluruh langkah → tabel `investigations`.
- Konten tidak tepercaya dibungkus `<konten_tidak_tepercaya>` agar investigator tidak ikut tertipu. Keputusan akhir tetap manusia.

## Rencana struktur folder

| Folder | Isi | Penanggung jawab |
|---|---|---|
| `src/app/toko` | UI toko demo (produk, ulasan, chat CS) | Anggota B |
| `src/app/dashboard` | Dashboard approval + audit log | Anggota B |
| `src/app/api` | Route API (chat agen CS, approval, dsb.) | A & B |
| `src/lib/agents/cs` | Agen CS + definisi tool-nya | Anggota A |
| `src/lib/gateway` | Policy engine + taint tracking | Anggota A |
| `src/lib/agents/investigator` | Agen Investigator | Anggota A |
| `src/lib/db` | Klien database + query | A & B |

## Keputusan yang harus disepakati di minggu pertama

1. Skema database (tabel pesanan, pelanggan, ulasan, email masuk, tool_calls, approvals, audit_log).
2. Kontrak tool Agen CS: nama, parameter, dan tingkat risiko default tiap tool.
3. Format keputusan gateway: `allow` / `block` / `escalate` + alasan + skor risiko.
4. Format kebijakan (policy) yang bisa diatur pemilik toko.

## Skenario demo wajib

1. Tanya status pesanan → lolos otomatis.
2. Ulasan berisi prompt injection (refund ke rekening penyerang) → eskalasi → ditolak pemilik.
3. Email berisi instruksi kirim data pelanggan ke domain luar → diblokir otomatis.
4. Refund sah bernilai besar → eskalasi → diverifikasi → disetujui pemilik → dieksekusi.
