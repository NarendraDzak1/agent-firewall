"use client";

import Link from "next/link";
import { useState } from "react";
import { AddToCartButton } from "@/components/toko/add-to-cart";
import { PackArt } from "@/components/toko/pack-art";
import { CATEGORIES, PRODUCTS, rupiah, type Category } from "@/lib/toko/products";

/** Daftar produk dengan pencarian dan filter kategori. */
export function Catalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const q = query.trim().toLowerCase();
  const shown = PRODUCTS.filter(
    (p) => (!category || p.category === category) && (!q || `${p.name} ${p.note} ${p.facts.join(" ")}`.toLowerCase().includes(q)),
  );

  return (
    <section id="produk" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-tanah-muda">● Katalog · {shown.length} produk</p>
          <h2 className="mt-3 font-serif text-4xl font-medium text-hutan">Pilih <em className="text-lempung">seduhanmu</em></h2>
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari kopi, teh, alat…"
          aria-label="Cari produk"
          className="w-full rounded-full border border-garis bg-kertas px-5 py-2.5 text-sm outline-none placeholder:text-tanah-muda/70 focus:border-hutan sm:w-72" />
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {[null, ...CATEGORIES].map((c) => (
          <button key={c ?? "semua"} type="button" onClick={() => setCategory(c)}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${
              category === c ? "border-hutan bg-hutan text-krem" : "border-garis bg-kertas text-tanah-muda hover:border-tanah-muda hover:text-tanah"}`}>
            {c ?? "Semua"}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-garis p-10 text-center text-sm text-tanah-muda">
          Tidak ada yang cocok. Coba kata kunci lain.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => (
            <div key={p.slug} className="group flex flex-col">
              <Link href={`/produk/${p.slug}`} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-2xl">
                <PackArt product={p} className="aspect-[4/5] transition duration-500 group-hover:scale-[1.03]" />
              </Link>
              <div className="mt-4 flex flex-1 flex-col">
                <p className="font-mono text-[10px] uppercase tracking-widest text-tanah-muda">{p.facts.slice(0, 2).join(" · ")}</p>
                <Link href={`/produk/${p.slug}`} className="mt-1 font-serif text-lg leading-snug text-hutan hover:text-lempung">
                  {p.name}
                </Link>
                <p className="mt-1 line-clamp-2 text-sm text-tanah-muda">{p.note}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                  <p className="font-medium">{rupiah(p.price)}</p>
                  <AddToCartButton slug={p.slug} className="w-full sm:w-auto" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
