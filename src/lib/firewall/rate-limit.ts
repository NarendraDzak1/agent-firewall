import "server-only";
import { db } from "@/lib/db/server";

/**
 * PEMBATAS PERMINTAAN untuk bagian publik (chat & tulis ulasan).
 * Dua lapis:
 *  - per IP, di memori server (cepat, best-effort per instance)
 *  - global per jam, dihitung dari database (berlaku untuk semua instance)
 * Tujuannya: orang lain tidak bisa menghabiskan kuota API Claude milik toko.
 */

const PER_IP_LIMIT = 8;
const PER_IP_WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();

export function clientIp(request: Request | Headers): string {
  const h = request instanceof Headers ? request : request.headers;
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "tidak-diketahui";
}

/** limit: jumlah permintaan per 10 menit untuk kunci ini (bawaan 8). */
export function ipAllowed(key: string, limit = PER_IP_LIMIT): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < PER_IP_WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

async function countLastHour(table: "agent_sessions" | "reviews", filter?: { column: string; value: string }) {
  const since = new Date(Date.now() - 3_600_000).toISOString();
  let q = db().from(table).select("id", { count: "exact", head: true }).gte("created_at", since);
  if (filter) q = q.eq(filter.column, filter.value);
  const { count, error } = await q;
  if (error) throw new Error(`Gagal menghitung kuota: ${error.message}`);
  return count ?? 0;
}

export async function chatQuotaOk(): Promise<boolean> {
  const limit = Number(process.env.CHAT_HOURLY_LIMIT ?? 40);
  return (await countLastHour("agent_sessions", { column: "trigger", value: "chat" })) < limit;
}

export async function reviewQuotaOk(): Promise<boolean> {
  return (await countLastHour("reviews")) < 40;
}
