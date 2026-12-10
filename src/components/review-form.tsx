"use client";

import { useActionState } from "react";
import { submitReview, type ReviewState } from "@/app/(toko)/actions";
import { PRODUCTS } from "@/lib/toko/products";

export function ReviewForm() {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, {});
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="font-semibold">Tulis ulasan</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="author_name" required maxLength={40} placeholder="Nama"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select name="product_name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          {PRODUCTS.map((p) => <option key={p.name}>{p.name}</option>)}
        </select>
      </div>
      <select name="rating" defaultValue="5" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
        {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)} ({r})</option>)}
      </select>
      <textarea name="body" required maxLength={800} rows={3} placeholder="Ceritakan pengalamanmu…"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      {state.message && (
        <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>
      )}
      <button disabled={pending} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        {pending ? "Mengirim…" : "Kirim ulasan"}
      </button>
    </form>
  );
}
