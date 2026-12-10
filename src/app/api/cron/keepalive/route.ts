import { connection } from "next/server";
import { db } from "@/lib/db/server";

/**
 * GET /api/cron/keepalive — dipanggil Vercel Cron sekali sehari (lihat vercel.json).
 *
 * Proyek Supabase tier gratis otomatis di-pause jika lama tidak ada aktivitas.
 * Query ringan harian ini menjaga database tetap aktif selama masa penjurian.
 *
 * Jika CRON_SECRET diatur, Vercel mengirim header "Authorization: Bearer <CRON_SECRET>"
 * dan permintaan lain ditolak. Endpoint ini hanya membaca jumlah baris, tanpa data.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const { count, error } = await db().from("policies").select("id", { count: "exact", head: true });
  if (error) {
    console.error("[cron/keepalive]", error.message);
    return Response.json({ ok: false }, { status: 500 });
  }
  return Response.json({ ok: true, policies: count, at: new Date().toISOString() });
}
