// Uji perhitungan harga keranjang & checkout (tanpa database).
// Jalankan: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { FREE_SHIPPING_MIN, MAX_QTY, PRODUCTS, SHIPPING, orderStatusLabel, priceCart } from "../src/lib/toko/products.ts";

test("subtotal = harga × jumlah, ongkir reguler ditambahkan", () => {
  const t = priceCart([{ slug: "kopi-gayo-arabika", qty: 2 }], "reguler");
  assert.equal(t.subtotal, 190_000);
  assert.equal(t.shippingCost, SHIPPING.reguler.cost);
  assert.equal(t.total, 190_000 + SHIPPING.reguler.cost);
});

test("gratis ongkir reguler mulai batas minimal belanja", () => {
  const t = priceCart([{ slug: "grinder-kopi-manual", qty: 1 }], "reguler");
  assert.ok(t.subtotal >= FREE_SHIPPING_MIN);
  assert.equal(t.shippingCost, 0);
});

test("ekspres tetap berbayar walaupun belanja besar", () => {
  const t = priceCart([{ slug: "grinder-kopi-manual", qty: 1 }], "ekspres");
  assert.equal(t.shippingCost, SHIPPING.ekspres.cost);
});

test("produk tak dikenal diabaikan; harga tidak bisa dikirim dari browser", () => {
  const t = priceCart([{ slug: "produk-palsu", qty: 3 }, { slug: "filter-kertas-v60", qty: 1 }]);
  assert.equal(t.lines.length, 1);
  assert.equal(t.subtotal, 30_000);
});

test("jumlah dibatasi 1 sampai MAX_QTY", () => {
  assert.equal(priceCart([{ slug: "teh-melati-premium", qty: 999 }]).lines[0].qty, MAX_QTY);
  assert.equal(priceCart([{ slug: "teh-melati-premium", qty: 0 }]).lines[0].qty, 1);
});

test("keranjang kosong → total 0 tanpa ongkir", () => {
  assert.deepEqual(priceCart([]), { lines: [], subtotal: 0, shippingCost: 0, total: 0 });
});

test("slug produk unik", () => {
  assert.equal(new Set(PRODUCTS.map((p) => p.slug)).size, PRODUCTS.length);
});

test("produk yang sama digabung; batas jumlah tidak bisa diakali dengan baris ganda", () => {
  const p = PRODUCTS[0];
  const t = priceCart([{ slug: p.slug, qty: 15 }, { slug: p.slug, qty: 15 }]);
  assert.equal(t.lines.length, 1);
  assert.equal(t.lines[0].qty, MAX_QTY);
});

test("pesanan COD tidak pernah berlabel 'Dibayar' sebelum barang diterima", () => {
  assert.equal(orderStatusLabel("dibayar", "transfer"), "Dibayar, sedang dikemas");
  assert.doesNotMatch(orderStatusLabel("dibayar", "cod"), /^Dibayar/);
  assert.doesNotMatch(orderStatusLabel("dikirim", "cod"), /^Dibayar/);
  assert.match(orderStatusLabel("selesai", "cod"), /dibayar saat diterima/);
  assert.equal(orderStatusLabel("direfund", "cod"), "Dana dikembalikan");
});

test("halaman lacak hanya menampilkan sebagian nama & alamat", async () => {
  const { maskAddress, maskName } = await import("../src/lib/toko/privacy.ts");
  assert.equal(maskName("Budi Contoh Santoso"), "Budi C. S.");
  assert.equal(maskName("Ren"), "Ren");
  assert.equal(maskAddress("Jl. Melati No. 5, Cibitung, Bekasi 17520"), "Jl.***, Cibitung, Bekasi 17520");
  assert.equal(maskAddress("Jl. Melati No. 5, Bekasi"), "Jl.***, Bekasi");
  assert.equal(maskAddress("Bekasi Wanajaya Cibitung"), "Bek***");
  assert.equal(maskName(null), null);
});
