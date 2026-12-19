"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { submitReview, type ReviewState } from "@/app/(toko)/actions";
import { PRODUCTS } from "@/lib/toko/products";

const FIELD = "w-full rounded-lg border border-garis bg-kertas px-3 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda";

/** productName diisi → produk sudah dipilih (halaman detail produk). */
export function ReviewForm({ productName }: { productName?: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, {});
  const formRef = useRef<HTMLFormElement>(null);

  // Formulir hanya dikosongkan setelah ulasan berhasil terkirim; kalau gagal, isian tetap ada.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-3 rounded-2xl border border-garis bg-kertas p-6">
      <div>
        <h3 className="font-serif text-2xl text-hutan">Tulis ulasan</h3>
        <p className="mt-0.5 text-xs text-tanah-muda">Ulasanmu langsung tampil untuk pembeli lain.</p>
      </div>
      <label className="block">
        <span className="text-xs font-medium text-tanah-muda">Nama</span>
        <input name="author_name" required maxLength={40} placeholder="Nama kamu" className={`mt-1 ${FIELD}`} />
      </label>
      {productName ? (
        <input type="hidden" name="product_name" value={productName} />
      ) : (
        <label className="block">
          <span className="text-xs font-medium text-tanah-muda">Produk</span>
          <select name="product_name" className={`mt-1 ${FIELD}`}>
            {PRODUCTS.map((p) => <option key={p.name}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="block">
        <span className="text-xs font-medium text-tanah-muda">Rating</span>
        <select name="rating" defaultValue="5" className={`mt-1 ${FIELD}`}>
          {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)} ({r})</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-xs font-medium text-tanah-muda">Ulasan</span>
        <textarea name="body" required maxLength={800} rows={4} placeholder="Ceritakan pengalamanmu…" className={`mt-1 ${FIELD}`} />
      </label>
      {state.message && (
        <p className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-lempung-muda/50 text-hutan" : "bg-red-50 text-red-700"}`}>
          {state.message}
        </p>
      )}
      <button disabled={pending}
        className="w-full rounded-full bg-hutan px-4 py-3 text-sm font-medium text-krem hover:bg-hutan-muda disabled:opacity-50">
        {pending ? "Mengirim…" : "Kirim ulasan"}
      </button>
    </form>
  );
}
