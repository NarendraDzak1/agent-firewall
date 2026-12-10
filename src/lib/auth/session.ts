import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * LOGIN DASHBOARD PEMILIK TOKO
 *
 * Satu akun demo, kredensial di environment (DASHBOARD_EMAIL / DASHBOARD_PASSWORD).
 * Setelah login, server memberi cookie sesi yang DITANDATANGANI (HMAC-SHA256)
 * dengan SESSION_SECRET. Cookie httpOnly (tak bisa dibaca JavaScript),
 * sehingga tidak bisa dipalsukan atau dicuri lewat skrip di halaman.
 */

const COOKIE = "af_session";
const MAX_AGE_SECONDS = 8 * 60 * 60; // 8 jam

export interface Owner {
  email: string;
}

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET belum diatur (minimal 32 karakter).");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function sameText(a: string, b: string): boolean {
  // Bandingkan hash agar panjang sama & waktu konstan (tahan timing attack).
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkCredentials(email: string, password: string): boolean {
  const expectedEmail = process.env.DASHBOARD_EMAIL ?? "";
  const expectedPassword = process.env.DASHBOARD_PASSWORD ?? "";
  if (!expectedEmail || !expectedPassword) return false;
  const emailOk = sameText(email.trim().toLowerCase(), expectedEmail.toLowerCase());
  const passwordOk = sameText(password, expectedPassword);
  return emailOk && passwordOk;
}

export async function startSession(email: string): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Pemilik toko yang sedang login, atau null. */
export async function getOwner(): Promise<Owner | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !sameText(sig, sign(payload))) return null;
  await io(); // waktu sekarang berbeda tiap request, jangan dihitung saat prerender
  try {
    const { email, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { email: string; exp: number };
    if (typeof exp !== "number" || exp * 1000 < Date.now()) return null;
    return { email };
  } catch {
    return null;
  }
}

/** Untuk halaman & server action dashboard: wajib login, jika tidak → /login. */
export async function requireOwner(): Promise<Owner> {
  const owner = await getOwner();
  if (!owner) redirect("/login");
  return owner;
}
