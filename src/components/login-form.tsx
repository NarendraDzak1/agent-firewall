"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/login/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-tanah">Email</span>
        <input name="email" type="email" required autoComplete="username"
          className="mt-1 w-full rounded-lg border border-garis bg-kertas px-3 py-2 outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-tanah">Kata sandi</span>
        <input name="password" type="password" required autoComplete="current-password"
          className="mt-1 w-full rounded-lg border border-garis bg-kertas px-3 py-2 outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
      </label>
      {state.error && <p className="rounded-lg bg-blokir-muda px-3 py-2 text-sm text-blokir">{state.error}</p>}
      <button disabled={pending}
        className="w-full rounded-full bg-hutan py-2.5 font-medium text-krem hover:bg-hutan-muda disabled:opacity-50">
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
