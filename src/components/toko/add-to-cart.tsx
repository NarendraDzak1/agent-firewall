"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/toko/icons";
import { addToCart } from "@/lib/toko/local-store";
import { MAX_QTY } from "@/lib/toko/products";

/** Tombol kecil "+ Keranjang" di kartu produk. */
export function AddToCartButton({ slug, className = "" }: { slug: string; className?: string }) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(t);
  }, [added]);
  return (
    <button type="button" onClick={() => { addToCart(slug); setAdded(true); }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
        added ? "border-hutan bg-hutan text-krem" : "border-hutan/40 text-hutan hover:border-hutan hover:bg-hutan-muda hover:text-krem"} ${className}`}>
      {added ? <><CheckIcon className="h-4 w-4" /> Masuk</> : "+ Keranjang"}
    </button>
  );
}

/** Pemilih jumlah + tombol beli di halaman detail produk. */
export function BuyBox({ slug }: { slug: string }) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="font-mono text-xs uppercase tracking-widest text-tanah-muda">Jumlah</span>
        <div className="flex items-center rounded-full border border-garis bg-kertas">
          <button type="button" aria-label="Kurangi" onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="h-10 w-10 rounded-full text-lg hover:bg-krem">−</button>
          <span className="w-8 text-center font-medium" aria-live="polite">{qty}</span>
          <button type="button" aria-label="Tambah" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
            className="h-10 w-10 rounded-full text-lg hover:bg-krem">+</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { addToCart(slug, qty); setAdded(true); }}
          className="flex-1 rounded-full border border-hutan px-5 py-3 font-medium text-hutan transition hover:bg-hutan-muda hover:text-krem">
          + Keranjang
        </button>
        <button type="button" onClick={() => { addToCart(slug, qty); router.push("/keranjang"); }}
          className="flex-1 rounded-full bg-hutan px-5 py-3 font-medium text-krem transition hover:bg-hutan-muda">
          Beli sekarang
        </button>
      </div>
      {added && (
        <p className="flex items-center gap-2 text-sm text-hutan" role="status">
          <CheckIcon className="h-4 w-4" /> Masuk keranjang.
          <button type="button" onClick={() => router.push("/keranjang")} className="font-medium underline underline-offset-4">Lihat keranjang</button>
        </p>
      )}
    </div>
  );
}
