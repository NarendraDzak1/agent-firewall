import "server-only";
import { db, must } from "@/lib/db/server";
import { maskAddress, maskName } from "@/lib/toko/privacy";
import { priceCart, type CartLine, type PaymentMethod, type ShippingMethod } from "@/lib/toko/products";

/**
 * PESANAN DARI HALAMAN TOKO
 *
 * - Harga dihitung ULANG di server dari katalog. Browser hanya mengirim
 *   slug produk + jumlah, jadi pembeli tidak bisa mengubah harga.
 * - Pesanan disimpan lewat fungsi database place_order() → pelanggan,
 *   pesanan, dan item tersimpan dalam satu transaksi.
 * - Detail pesanan hanya diberikan jika nomor pesanan DAN email cocok,
 *   supaya orang lain tidak bisa mengintip pesanan dengan menebak nomor.
 */

export interface Buyer {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export async function placeOrder(
  cart: CartLine[],
  buyer: Buyer,
  shipping: ShippingMethod,
  payment: PaymentMethod,
): Promise<{ orderId: string; total: number }> {
  const totals = priceCart(cart, shipping);
  if (totals.lines.length === 0) throw new Error("Keranjang kosong.");

  const orderId = must(
    await db().rpc("place_order", {
      p_email: buyer.email,
      p_name: buyer.name,
      p_phone: buyer.phone,
      p_address: buyer.address,
      p_shipping_method: shipping,
      p_shipping_cost: totals.shippingCost,
      p_payment_method: payment,
      p_items: totals.lines.map((l) => ({ product_name: l.product.name, unit_price: l.product.price, quantity: l.qty })),
    }),
    "Gagal membuat pesanan",
  ) as string;
  return { orderId, total: totals.total };
}

export interface OrderDetail {
  id: string;
  status: string;
  createdAt: string;
  total: number;
  shippingCost: number | null;
  shippingMethod: string | null;
  paymentMethod: string | null;
  shippingName: string | null;
  shippingAddress: string | null;
  items: { productName: string; unitPrice: number; quantity: number }[];
}

/**
 * Detail pesanan, hanya jika email cocok dengan pemilik pesanan. Selain itu null.
 * Nama & alamat disensor sebagian (lihat privacy.ts): halaman ini untuk pembeli, bukan pemilik toko.
 */
export async function findOrderForBuyer(orderId: string, email: string): Promise<OrderDetail | null> {
  const { data, error } = await db()
    .from("orders")
    .select(
      "id, status, created_at, total, shipping_cost, shipping_method, payment_method, shipping_name, shipping_address, " +
        "customers!inner(email), order_items(product_name, unit_price, quantity)",
    )
    .eq("id", orderId)
    .eq("customers.email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
  if (!data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = data as any;
  return {
    id: row.id,
    status: row.status,
    createdAt: row.created_at,
    total: row.total,
    shippingCost: row.shipping_cost,
    shippingMethod: row.shipping_method,
    paymentMethod: row.payment_method,
    shippingName: maskName(row.shipping_name),
    shippingAddress: maskAddress(row.shipping_address),
    items: (row.order_items ?? []).map((i: { product_name: string; unit_price: number; quantity: number }) => ({
      productName: i.product_name,
      unitPrice: i.unit_price,
      quantity: i.quantity,
    })),
  };
}

/** Jumlah pesanan dari checkout dalam 1 jam terakhir (batas global anti-spam). */
export async function checkoutQuotaOk(): Promise<boolean> {
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error } = await db()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("source", "checkout")
    .gte("created_at", since);
  if (error) throw new Error(`Gagal menghitung kuota: ${error.message}`);
  return (count ?? 0) < Number(process.env.CHECKOUT_HOURLY_LIMIT ?? 30);
}
