"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, must } from "@/lib/db/server";
import { clientIp, ipAllowed, reviewQuotaOk } from "@/lib/firewall/rate-limit";
import { checkoutQuotaOk, findOrderForBuyer, placeOrder, type OrderDetail } from "@/lib/toko/orders";
import { MAX_QTY, PAYMENT, PRODUCTS, SHIPPING } from "@/lib/toko/products";

// ---------------------------------------------------------------------
// Ulasan
// ---------------------------------------------------------------------
export interface ReviewState {
  ok?: boolean;
  message?: string;
}

const Review = z.object({
  product_name: z.enum(PRODUCTS.map((p) => p.name) as [string, ...string[]]),
  author_name: z.string().trim().min(2).max(40),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(5).max(800),
});

/**
 * Pengunjung boleh menulis ulasan — termasuk ulasan berisi "serangan".
 * Justru itu demonya: ulasan disimpan apa adanya sebagai konten TIDAK
 * TEPERCAYA, dan Agent Firewall yang menjaga ketika agen membacanya.
 */
export async function submitReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const parsed = Review.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Lengkapi nama (2–40 huruf), rating, dan isi ulasan (5–800 huruf)." };

  if (!ipAllowed(`review:${clientIp(await headers())}`) || !(await reviewQuotaOk())) {
    return { ok: false, message: "Terlalu banyak ulasan. Coba lagi nanti." };
  }
  must(await db().from("reviews").insert(parsed.data), "Gagal menyimpan ulasan");
  refresh();
  return { ok: true, message: "Terima kasih! Ulasanmu sudah tampil." };
}

// ---------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------
const Checkout = z.object({
  cart: z
    .array(z.object({ slug: z.string().max(60), qty: z.number().int().min(1).max(MAX_QTY) }))
    .min(1)
    .max(PRODUCTS.length),
  name: z.string().trim().min(2, "Nama minimal 2 huruf").max(60),
  email: z.string().trim().toLowerCase().email("Email tidak valid").max(100),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/, "Nomor HP 8–20 digit"),
  address: z.string().trim().min(10, "Alamat minimal 10 huruf").max(300),
  shipping: z.enum(Object.keys(SHIPPING) as [keyof typeof SHIPPING]),
  payment: z.enum(Object.keys(PAYMENT) as [keyof typeof PAYMENT]),
});
export type CheckoutInput = z.input<typeof Checkout>;

export type CheckoutResult = { ok: true; orderId: string; email: string } | { ok: false; message: string };

export async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  const parsed = Checkout.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid." };

  const { cart, shipping, payment, ...buyer } = parsed.data;
  try {
    if (!ipAllowed(`checkout:${clientIp(await headers())}`) || !(await checkoutQuotaOk())) {
      return { ok: false, message: "Terlalu banyak pesanan dalam waktu singkat. Coba lagi nanti." };
    }
    const { orderId } = await placeOrder(cart, buyer, shipping, payment);
    return { ok: true, orderId, email: buyer.email };
  } catch (err) {
    console.error("[checkout]", err);
    return { ok: false, message: "Pesanan gagal dibuat. Coba lagi sebentar." };
  }
}

// ---------------------------------------------------------------------
// Lacak pesanan (nomor pesanan + email harus cocok)
// ---------------------------------------------------------------------
const Track = z.object({
  orderId: z.string().trim().toUpperCase().regex(/^ORD-[0-9]{1,10}$/),
  email: z.string().trim().toLowerCase().email().max(100),
});

export type TrackResult = { ok: true; order: OrderDetail } | { ok: false; message: string };

export async function trackOrder(orderId: string, email: string): Promise<TrackResult> {
  const parsed = Track.safeParse({ orderId, email });
  if (!parsed.success) return { ok: false, message: "Isi nomor pesanan (mis. ORD-48213957) dan email yang dipakai saat memesan." };
  if (!ipAllowed(`track:${clientIp(await headers())}`)) {
    return { ok: false, message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  }
  let order: OrderDetail | null;
  try {
    order = await findOrderForBuyer(parsed.data.orderId, parsed.data.email);
  } catch (err) {
    console.error("[lacak pesanan]", err);
    return { ok: false, message: "Data pesanan sedang tidak bisa dimuat. Coba lagi sebentar." };
  }
  // Pesan yang sama untuk "tidak ada" dan "email salah": tidak membocorkan nomor pesanan mana yang ada.
  if (!order) return { ok: false, message: "Pesanan tidak ditemukan. Periksa kembali nomor pesanan dan email." };
  return { ok: true, order };
}
