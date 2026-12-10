"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, must } from "@/lib/db/server";
import { clientIp, ipAllowed, reviewQuotaOk } from "@/lib/firewall/rate-limit";
import { PRODUCTS } from "@/lib/toko/products";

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
