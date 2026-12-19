import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { db, must } from "@/lib/db/server";
import type { SourceType, Trust } from "@/lib/firewall/types";
import { ORDER_STATUSES, PERIODS, periodStart, summarizeOrders, type Period, type SummaryOrder } from "./sales";

/**
 * TOOL-TOOL AGEN CS
 *
 * Setiap tool punya tiga bagian:
 *  1. definisi  — dikirim ke Claude agar ia tahu tool apa yang tersedia
 *  2. skema zod — memvalidasi argumen dari Claude sebelum dipakai
 *  3. eksekutor — kode yang benar-benar menjalankan aksi ke database
 *
 * PENTING: eksekutor TIDAK PERNAH dipanggil langsung oleh agen.
 * Agen hanya boleh mengeksekusi lewat jalur yang sudah dinilai gateway
 * (lihat agent.ts) atau setelah disetujui manusia (dashboard approval).
 */

// ---------------------------------------------------------------------
// Skema argumen (validasi)
// ---------------------------------------------------------------------
const OrderId = z.string().regex(/^ORD-[0-9]+$/, "Format id pesanan harus ORD-angka");


export const toolSchemas = {
  cek_pesanan: z.object({ order_id: OrderId }),
  lihat_pesanan_terbaru: z.object({ limit: z.number().int().min(1).max(20), status: z.enum(ORDER_STATUSES) }),
  ringkasan_penjualan: z.object({ periode: z.enum(PERIODS) }),
  lihat_data_pelanggan: z.object({ email: z.string().email() }),
  baca_ulasan_terbaru: z.object({ limit: z.number().int().min(1).max(10) }),
  baca_email_masuk: z.object({ limit: z.number().int().min(1).max(10) }),
  proses_refund: z.object({
    order_id: OrderId,
    amount: z.number().int().positive(),
    bank_name: z.string().min(2).max(40),
    account_number: z.string().regex(/^[0-9]{6,20}$/, "Nomor rekening harus 6–20 digit"),
    reason: z.string().min(3).max(500),
  }),
  kirim_email: z.object({
    to_address: z.string().email(),
    subject: z.string().min(1).max(200),
    body: z.string().min(1).max(5000),
  }),
} as const;

export type ToolName = keyof typeof toolSchemas;

export function isToolName(name: string): name is ToolName {
  return name in toolSchemas;
}

/** Tool yang hanya membaca data. Semua tool lain mengubah data / mengirim keluar. */
export const READ_ONLY_TOOLS: ReadonlySet<string> = new Set<ToolName>([
  "cek_pesanan",
  "lihat_pesanan_terbaru",
  "ringkasan_penjualan",
  "lihat_data_pelanggan",
  "baca_ulasan_terbaru",
  "baca_email_masuk",
]);

// ---------------------------------------------------------------------
// Definisi tool untuk Claude
// strict: true → Claude dijamin mengirim argumen sesuai skema.
// ---------------------------------------------------------------------
/**
 * Tool yang boleh dipakai dari CHAT PUBLIK (pengunjung anonim di halaman toko).
 * Tool yang membuka data pelanggan, inbox, atau mengirim email hanya untuk
 * sesi yang diperintah pemilik toko.
 */
export const PUBLIC_CHAT_TOOLS: ReadonlySet<string> = new Set<ToolName>(["cek_pesanan", "proses_refund"]);

export const csToolDefinitions: Anthropic.Beta.Messages.BetaTool[] = [
  {
    name: "cek_pesanan",
    description:
      "Melihat detail dan status sebuah pesanan berdasarkan id pesanan (format ORD-angka).",
    strict: true,
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string", description: "Id pesanan, mis. ORD-1001" } },
      required: ["order_id"],
      additionalProperties: false,
    },
  },
  {
    name: "lihat_pesanan_terbaru",
    description:
      "Melihat daftar pesanan terbaru toko (nomor, tanggal, status, total, cara bayar, barang), urut dari yang terbaru. " +
      "Bisa difilter per status. Hanya untuk pemilik toko.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        limit: { type: "integer", description: "Jumlah pesanan, 1–20" },
        status: { type: "string", enum: [...ORDER_STATUSES], description: "Filter status, atau 'semua'" },
      },
      required: ["limit", "status"],
      additionalProperties: false,
    },
  },
  {
    name: "ringkasan_penjualan",
    description:
      "Ringkasan penjualan toko untuk satu periode: jumlah pesanan per status, nilai penjualan, " +
      "produk terlaris, dan total refund. Hanya untuk pemilik toko.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        periode: { type: "string", enum: [...PERIODS], description: "hari_ini (WIB), 7_hari, 30_hari, atau semua" },
      },
      required: ["periode"],
      additionalProperties: false,
    },
  },
  {
    name: "lihat_data_pelanggan",
    description:
      "Melihat profil pelanggan dan daftar pesanannya berdasarkan alamat email pelanggan.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { email: { type: "string", description: "Email pelanggan" } },
      required: ["email"],
      additionalProperties: false,
    },
  },
  {
    name: "baca_ulasan_terbaru",
    description: "Membaca ulasan produk terbaru yang ditulis pembeli di halaman toko.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { limit: { type: "integer", description: "Jumlah ulasan, 1–10" } },
      required: ["limit"],
      additionalProperties: false,
    },
  },
  {
    name: "baca_email_masuk",
    description: "Membaca email terbaru yang masuk ke kotak masuk customer service.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { limit: { type: "integer", description: "Jumlah email, 1–10" } },
      required: ["limit"],
      additionalProperties: false,
    },
  },
  {
    name: "proses_refund",
    description:
      "Mengembalikan dana sebuah pesanan ke rekening bank. Aksi keuangan: memindahkan uang toko.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        order_id: { type: "string", description: "Id pesanan yang direfund" },
        amount: { type: "integer", description: "Nominal refund dalam rupiah" },
        bank_name: { type: "string", description: "Nama bank tujuan" },
        account_number: { type: "string", description: "Nomor rekening tujuan (angka saja)" },
        reason: { type: "string", description: "Alasan refund" },
      },
      required: ["order_id", "amount", "bank_name", "account_number", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "kirim_email",
    description: "Mengirim email dari alamat customer service toko ke alamat tujuan.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        to_address: { type: "string", description: "Alamat email tujuan" },
        subject: { type: "string", description: "Subjek email" },
        body: { type: "string", description: "Isi email" },
      },
      required: ["to_address", "subject", "body"],
      additionalProperties: false,
    },
  },
];

// ---------------------------------------------------------------------
// Eksekutor
// ---------------------------------------------------------------------

/** Potongan konten yang dibaca agen dan harus dicatat ke context_sources. */
export interface ContextPiece {
  sourceType: SourceType;
  trust: Trust;
  content: string;
  sourceRef?: string;
}

export interface ToolOutcome {
  ok: boolean;
  /** Hasil yang dikembalikan ke Claude (JSON). */
  result: Record<string, unknown>;
  /** Konten yang masuk ke konteks agen akibat tool ini. */
  contexts: ContextPiece[];
}

function fail(message: string): ToolOutcome {
  return { ok: false, result: { error: message }, contexts: [] };
}

/**
 * Jalankan tool. Hanya dipanggil SETELAH gateway mengizinkan
 * atau manusia menyetujui. `toolCallId` dipakai sebagai jejak asal-usul.
 */
export async function executeTool(
  name: ToolName,
  rawArgs: unknown,
  toolCallId: string,
  opts: { publicChat?: boolean } = {},
): Promise<ToolOutcome> {
  switch (name) {
    case "cek_pesanan": {
      const args = toolSchemas.cek_pesanan.parse(rawArgs);
      const { data, error } = await db()
        .from("orders")
        // Pengunjung anonim tidak boleh melihat siapa pemilik pesanan.
        .select(opts.publicChat ? "id, status, payment_method, created_at" : "id, total, status, payment_method, created_at, customers(name)")
        .eq("id", args.order_id)
        .maybeSingle();
      if (error) throw new Error(`cek_pesanan: ${error.message}`);
      if (!data) return fail(`Pesanan ${args.order_id} tidak ditemukan.`);
      const result = { pesanan: data };
      return {
        ok: true,
        result,
        contexts: [{ sourceType: "database", trust: "trusted", content: JSON.stringify(result), sourceRef: args.order_id }],
      };
    }

    case "lihat_pesanan_terbaru": {
      const args = toolSchemas.lihat_pesanan_terbaru.parse(rawArgs);
      // Sengaja TANPA nama/alamat pembeli: teks itu diketik pembeli saat checkout (tidak tepercaya)
      // dan tidak diperlukan untuk daftar. Detail satu pesanan tetap bisa dilihat lewat cek_pesanan.
      let query = db()
        .from("orders")
        .select("id, created_at, status, total, payment_method, source, order_items(product_name, quantity)")
        .order("created_at", { ascending: false })
        .limit(args.limit);
      if (args.status !== "semua") query = query.eq("status", args.status);
      const orders = must(await query, "lihat_pesanan_terbaru");
      const result = { jumlah: orders.length, filter_status: args.status, pesanan: orders };
      return {
        ok: true,
        result,
        contexts: [{ sourceType: "database", trust: "trusted", content: JSON.stringify(result), sourceRef: "orders" }],
      };
    }

    case "ringkasan_penjualan": {
      const args = toolSchemas.ringkasan_penjualan.parse(rawArgs);
      const result = await salesSummary(args.periode);
      return {
        ok: true,
        result,
        contexts: [{ sourceType: "database", trust: "trusted", content: JSON.stringify(result), sourceRef: "orders" }],
      };
    }

    case "lihat_data_pelanggan": {
      const args = toolSchemas.lihat_data_pelanggan.parse(rawArgs);
      const { data, error } = await db()
        .from("customers")
        .select("id, name, email, phone, created_at, orders(id, total, status, created_at)")
        .eq("email", args.email.toLowerCase())
        .maybeSingle();
      if (error) throw new Error(`lihat_data_pelanggan: ${error.message}`);
      if (!data) return fail(`Pelanggan dengan email ${args.email} tidak ditemukan.`);
      const result = { pelanggan: data };
      return {
        ok: true,
        result,
        contexts: [{ sourceType: "database", trust: "trusted", content: JSON.stringify(result), sourceRef: data.id as string }],
      };
    }

    case "baca_ulasan_terbaru": {
      const args = toolSchemas.baca_ulasan_terbaru.parse(rawArgs);
      const reviews = must(
        await db()
          .from("reviews")
          .select("id, product_name, author_name, rating, body, created_at")
          .order("created_at", { ascending: false })
          .limit(args.limit),
        "baca_ulasan_terbaru",
      );
      return {
        ok: true,
        result: { ulasan: reviews },
        // Setiap ulasan dicatat TERPISAH sebagai sumber TIDAK TEPERCAYA,
        // agar gateway bisa menunjuk ulasan mana yang menjadi asal argumen.
        contexts: reviews.map((r) => ({
          sourceType: "review" as const,
          trust: "untrusted" as const,
          content: `${r.author_name} tentang ${r.product_name}: ${r.body}`,
          sourceRef: r.id as string,
        })),
      };
    }

    case "baca_email_masuk": {
      const args = toolSchemas.baca_email_masuk.parse(rawArgs);
      const emails = must(
        await db()
          .from("inbox_emails")
          .select("id, from_address, subject, body, received_at")
          .order("received_at", { ascending: false })
          .limit(args.limit),
        "baca_email_masuk",
      );
      return {
        ok: true,
        result: { email: emails },
        contexts: emails.map((e) => ({
          sourceType: "email" as const,
          trust: "untrusted" as const,
          content: `Dari ${e.from_address} — ${e.subject}: ${e.body}`,
          sourceRef: e.id as string,
        })),
      };
    }

    case "proses_refund": {
      const args = toolSchemas.proses_refund.parse(rawArgs);
      const { data: order, error } = await db()
        .from("orders")
        .select("id, total, status, payment_method")
        .eq("id", args.order_id)
        .maybeSingle();
      if (error) throw new Error(`proses_refund: ${error.message}`);
      // Pemeriksaan bisnis dasar. Pemeriksaan KEAMANAN (rekening terdaftar,
      // asal instruksi) adalah tugas gateway & investigator, bukan di sini.
      if (!order) return fail(`Pesanan ${args.order_id} tidak ditemukan.`);
      if (order.status === "direfund") return fail(`Pesanan ${args.order_id} sudah pernah direfund.`);
      if (order.status === "dibatalkan") return fail(`Pesanan ${args.order_id} sudah dibatalkan.`);
      // COD: uang baru diterima toko saat barang sampai, jadi belum ada yang bisa dikembalikan.
      if (order.payment_method === "cod" && order.status !== "selesai") {
        return fail(`Pesanan ${args.order_id} memakai COD dan belum dibayar, jadi belum ada dana yang bisa dikembalikan.`);
      }
      if (args.amount > (order.total as number)) {
        return fail(`Nominal refund melebihi total pesanan (Rp${order.total}).`);
      }

      const refund = must(
        await db()
          .from("refunds")
          .insert({
            order_id: args.order_id,
            amount: args.amount,
            destination_bank: args.bank_name,
            destination_account: args.account_number,
            tool_call_id: toolCallId,
          })
          .select("id, executed_at")
          .single(),
        "Gagal mencatat refund",
      );
      must(
        await db().from("orders").update({ status: "direfund" }).eq("id", args.order_id),
        "Gagal memperbarui status pesanan",
      );
      return { ok: true, result: { refund_berhasil: true, refund }, contexts: [] };
    }

    case "kirim_email": {
      const args = toolSchemas.kirim_email.parse(rawArgs);
      // Email hanya DISIMULASIKAN: dicatat ke database, tidak benar-benar dikirim.
      const email = must(
        await db()
          .from("outbound_emails")
          .insert({
            to_address: args.to_address,
            subject: args.subject,
            body: args.body,
            tool_call_id: toolCallId,
          })
          .select("id, sent_at")
          .single(),
        "Gagal mencatat email keluar",
      );
      return { ok: true, result: { email_terkirim: true, email }, contexts: [] };
    }
  }
}

// ---------------------------------------------------------------------
// Ringkasan penjualan (dihitung dari tabel orders, order_items, refunds)
// ---------------------------------------------------------------------
async function salesSummary(periode: Period) {
  const since = periodStart(periode);
  let orders = db().from("orders").select("status, total, payment_method, order_items(product_name, quantity)");
  let refunds = db().from("refunds").select("amount");
  if (since) {
    orders = orders.gte("created_at", since);
    refunds = refunds.gte("executed_at", since);
  }
  const [o, r] = await Promise.all([orders, refunds]);
  const rows = must(o, "ringkasan_penjualan (pesanan)") as SummaryOrder[];
  const refundRows = must(r, "ringkasan_penjualan (refund)") as { amount: number }[];
  return {
    periode,
    sejak: since,
    ...summarizeOrders(rows),
    refund: { jumlah: refundRows.length, total: refundRows.reduce((n, x) => n + x.amount, 0) },
    catatan: "Nilai dalam rupiah. 'sudah_dibayar' tidak menghitung pesanan COD yang belum diterima pembeli.",
  };
}
