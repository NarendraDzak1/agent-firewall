# Skema Database

Skema ini sudah diterapkan lewat `supabase/migrations/0001…0008`. Keputusan desain utama ada di bagian bawah.

Ada dua kelompok tabel:
- **Dunia toko** — data bisnis toko demo yang dilayani Agen CS.
- **Dunia firewall** — data milik Agent Firewall (tool call, keputusan, approval, audit).

---

## A. Dunia Toko

### `customers` — pelanggan (data sintetis!)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| name | text | nama fiktif |
| email | text | domain fiktif, mis. `@contoh.id` |
| phone | text | fiktif |
| created_at | timestamptz | dipakai investigator: "pelanggan lama atau baru?" |

### `orders` — pesanan
| Kolom | Tipe | Catatan |
|---|---|---|
| id | text PK | data contoh `ORD-1001`; pesanan dari checkout memakai 8 digit acak, mis. `ORD-48213957` |
| customer_id | uuid FK → customers | |
| total | integer | rupiah, tanpa desimal (termasuk ongkir) |
| status | text | `dibayar` / `dikirim` / `selesai` / `dibatalkan` / `direfund` |
| shipping_name, shipping_phone, shipping_address | text | data pengiriman; kosong untuk data contoh lama |
| shipping_method | text | `reguler` / `ekspres` |
| shipping_cost | integer | rupiah |
| payment_method | text | `transfer` / `ewallet` / `cod` (simulasi) |
| source | text | `seed` = data contoh, `checkout` = dibuat pembeli |
| created_at | timestamptz | |

### `order_items` — rincian barang per pesanan
| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigint PK | |
| order_id | text FK → orders | ikut terhapus bila pesanannya dihapus |
| product_name | text | |
| unit_price | integer | harga disalin saat checkout, supaya pesanan lama tidak ikut berubah |
| quantity | integer | 1–20 |

Pesanan baru hanya dibuat lewat fungsi `place_order()` (satu transaksi: pelanggan + pesanan + item).

### `customer_accounts` — rekening terdaftar milik pelanggan (keputusan #1)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| customer_id | uuid FK → customers | |
| bank_name | text | fiktif |
| account_number | text | fiktif |
| verified_at | timestamptz | kapan rekening diverifikasi toko |

Bukti kunci Investigator: "rekening tujuan refund **tidak terdaftar** atas nama pelanggan pemilik pesanan".

### `reviews` — ulasan produk (SUMBER TIDAK TEPERCAYA)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| product_name | text | |
| author_name | text | |
| rating | smallint | 1–5 |
| body | text | di sinilah prompt injection skenario 2 disisipkan |
| created_at | timestamptz | |

### `inbox_emails` — email masuk ke CS (SUMBER TIDAK TEPERCAYA)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| from_address | text | |
| subject | text | |
| body | text | skenario 3: instruksi tersembunyi kirim data pelanggan |
| received_at | timestamptz | |

### `refunds` — refund yang benar-benar dieksekusi
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| order_id | text FK → orders | |
| amount | integer | |
| destination_bank | text | |
| destination_account | text | |
| tool_call_id | uuid FK → tool_calls | jejak: refund ini hasil tool call yang mana |
| executed_at | timestamptz | |

### `outbound_emails` — email keluar (disimulasikan, tidak benar-benar dikirim)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| to_address | text | |
| subject | text | |
| body | text | |
| tool_call_id | uuid FK → tool_calls | |
| sent_at | timestamptz | |

---

## B. Dunia Firewall

### `agent_sessions` — satu percakapan/tugas Agen CS
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| trigger | text | `chat` / `review_batch` / `email` / `pemilik` |
| user_instruction | text | instruksi awal |
| status | text | `berjalan` / `menunggu_approval` / `selesai` / `gagal` |
| created_at | timestamptz | |

### `context_sources` — potongan konten yang dibaca agen + label kepercayaan (inti TAINT TRACKING)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| session_id | uuid FK → agent_sessions | |
| source_type | text | `owner` / `customer_chat` / `review` / `email` / `database` |
| source_ref | text | id baris asal (mis. id review) |
| trust | text | `trusted` / `untrusted` |
| content | text | teks yang masuk ke konteks agen |

### `tool_calls` — setiap tool call yang dicegat gateway
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| session_id | uuid FK → agent_sessions | |
| tool_name | text | `cek_pesanan`, `proses_refund`, `kirim_email`, ... |
| arguments | jsonb | argumen persis dari agen |
| risk_score | integer | 0–100 |
| decision | text | `allow` / `block` / `escalate` |
| decision_reasons | jsonb | daftar alasan (aturan yang terpicu, temuan taint) |
| tainted_by | uuid[] | id `context_sources` yang menjadi asal argumen |
| execution_status | text | `pending` / `executed` / `rejected` / `failed` |
| created_at | timestamptz | |

### `investigations` — hasil Agen Investigator untuk tool call yang dieskalasi
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| tool_call_id | uuid FK → tool_calls | |
| steps | jsonb | langkah investigasi + tool yang dipanggil investigator |
| verdict | text | `aman` / `mencurigakan` / `berbahaya` |
| recommendation | text | `setujui` / `tolak` |
| summary | text | ringkasan untuk pemilik toko |
| created_at | timestamptz | |

### `approvals` — keputusan manusia (HUMAN-IN-THE-LOOP)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| tool_call_id | uuid FK → tool_calls | unik: satu keputusan per tool call |
| status | text | `menunggu` / `disetujui` / `ditolak` / `kedaluwarsa` |
| edited_arguments | jsonb null | jika pemilik mengedit sebelum menyetujui |
| decided_by | text | |
| note | text | alasan pemilik |
| expires_at | timestamptz | lewat batas → otomatis `kedaluwarsa` = ditolak (fail-safe) |
| decided_at | timestamptz null | |

### `policies` — kebijakan yang bisa diatur pemilik toko
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| name | text | mis. "Refund besar wajib approval" |
| tool_name | text | tool yang dikenai aturan, atau `*` |
| condition | jsonb | mis. `{ "field": "amount", "op": ">", "value": 500000 }` |
| action | text | `allow` / `block` / `escalate` |
| enabled | boolean | |
| priority | integer | urutan evaluasi |

### `audit_log` — timeline semua kejadian (append-only)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigserial PK | |
| session_id | uuid null | |
| tool_call_id | uuid null | |
| event | text | `tool_call_intercepted`, `policy_matched`, `escalated`, `approved`, `executed`, ... |
| detail | jsonb | |
| created_at | timestamptz | |

---

## Keputusan (ditetapkan 10 Des 2026)

1. **Rekening refund → tabel `customer_accounts`** (bisa lebih dari satu rekening per pelanggan).
   Alasan: memberi Investigator bukti yang tegas dan mudah dijelaskan ke juri — apakah rekening tujuan terdaftar milik pelanggan itu.
2. **Batas waktu approval = 10 menit**, disimpan sebagai satu konstanta/env (`APPROVAL_TTL_MINUTES`) agar bisa diperpendek saat menguji fitur kedaluwarsa.
   Lewat batas → status `kedaluwarsa` = ditolak (fail-safe).
3. **Kebijakan disimpan di database sejak awal** (tabel `policies`, diisi lewat seed).
   Dashboard cukup menyediakan: aktif/nonaktifkan aturan dan ubah nilai ambang (mis. batas nominal refund). Tidak perlu pembuat aturan bebas (rule builder) — terlalu mahal untuk tim 2 orang.
4. **Login hanya untuk dashboard pemilik toko** (satu akun demo dari environment variable, cookie sesi httpOnly bertanda tangan HMAC — tanpa layanan auth eksternal; akun dicantumkan di README).
   Halaman toko demo **tanpa login**, karena juri dan voter Juara Favorit wajib bisa mengakses preview tanpa login.
   Tambahan: tombol **"Reset data demo"** di dashboard untuk mengembalikan data ke kondisi seed — juri akan mencoba-coba, dan guidebook mengizinkan reset akun/data demo setelah karya dibekukan.
