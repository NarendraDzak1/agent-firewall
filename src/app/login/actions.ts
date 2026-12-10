"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { checkCredentials, endSession, startSession } from "@/lib/auth/session";
import { audit } from "@/lib/firewall/records";
import { clientIp, ipAllowed } from "@/lib/firewall/rate-limit";

export interface LoginState {
  error?: string;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!ipAllowed(`login:${clientIp(await headers())}`)) {
    return { error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  }
  if (!checkCredentials(email, password)) {
    await audit({ event: "login_failed", detail: { email: email.slice(0, 100) } });
    return { error: "Email atau kata sandi salah." };
  }
  await startSession(email.trim().toLowerCase());
  await audit({ event: "login_success", detail: { email: email.trim().toLowerCase() } });
  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
