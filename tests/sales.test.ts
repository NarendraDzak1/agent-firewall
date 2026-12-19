// Uji hitungan ringkasan penjualan untuk Agen CS (tanpa database).
// Jalankan: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { periodStart, summarizeOrders } from "../src/lib/agents/cs/sales.ts";

test("'hari ini' dimulai pukul 00.00 WIB", () => {
  // 20 Des 2026 pukul 08.00 WIB = 01.00 UTC → awal hari = 19 Des 17.00 UTC
  assert.equal(periodStart("hari_ini", new Date("2026-12-20T01:00:00Z")), "2026-12-19T17:00:00.000Z");
  // 20 Des 2026 pukul 02.00 WIB = 19 Des 19.00 UTC → tetap 19 Des 17.00 UTC
  assert.equal(periodStart("hari_ini", new Date("2026-12-19T19:00:00Z")), "2026-12-19T17:00:00.000Z");
  assert.equal(periodStart("semua"), null);
});

test("ringkasan: batal/refund tidak dihitung, COD dibayar hanya saat selesai", () => {
  const s = summarizeOrders([
    { status: "dibayar", total: 100000, payment_method: "transfer", order_items: [{ product_name: "Gayo", quantity: 2 }] },
    { status: "dikirim", total: 50000, payment_method: "cod", order_items: [{ product_name: "Toraja", quantity: 1 }] },
    { status: "selesai", total: 70000, payment_method: "cod", order_items: [{ product_name: "Gayo", quantity: 1 }] },
    { status: "direfund", total: 999000, payment_method: "transfer", order_items: [{ product_name: "Mesin", quantity: 1 }] },
  ]);
  assert.equal(s.jumlah_pesanan, 4);
  assert.equal(s.nilai_pesanan_aktif, 220000);
  assert.equal(s.sudah_dibayar, 170000);
  assert.deepEqual(s.produk_terlaris[0], { produk: "Gayo", jumlah: 3 });
  assert.ok(!s.produk_terlaris.some((p) => p.produk === "Mesin"));
  assert.equal(s.per_status.direfund, 1);
});
