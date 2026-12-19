"use client";

import Link from "next/link";
import { CartIcon } from "@/components/toko/icons";
import { PackArt } from "@/components/toko/pack-art";
import { setQty, useCart } from "@/lib/toko/local-store";
import { FREE_SHIPPING_MIN, MAX_QTY, priceCart, rupiah } from "@/lib/toko/products";

export function CartView() {
  const cart = useCart();
  const totals = priceCart(cart);

  if (totals.lines.length === 0) {
    return (
      <div className="rounded-[2rem] border border-dashed border-garis bg-kertas p-14 text-center">
        <CartIcon className="mx-auto h-12 w-12 text-tanah-muda" />
        <p className="mt-5 font-serif text-2xl text-hutan">Keranjangmu masih kosong</p>
        <p className="mt-1 text-tanah-muda">Pilih dulu biji kopi atau teh untuk pagimu.</p>
        <Link href="/#produk" className="mt-7 inline-block rounded-full bg-hutan px-7 py-3 font-medium text-krem hover:bg-hutan-muda">
          Mulai belanja
        </Link>
      </div>
    );
  }

  const toFree = FREE_SHIPPING_MIN - totals.subtotal;
  const progress = Math.min(100, Math.round((totals.subtotal / FREE_SHIPPING_MIN) * 100));
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
      <ul className="divide-y divide-garis border-y border-garis">
        {totals.lines.map(({ product, qty, lineTotal }) => (
          <li key={product.slug} className="flex gap-4 py-5">
            <Link href={`/produk/${product.slug}`} className="block h-24 w-20 shrink-0 overflow-hidden rounded-xl">
              <PackArt product={product} size="sm" className="h-full w-full" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-widest text-tanah-muda">{product.category}</p>
                <Link href={`/produk/${product.slug}`} className="font-serif text-lg text-hutan hover:text-lempung">{product.name}</Link>
                <p className="text-sm text-tanah-muda">{rupiah(product.price)}</p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="flex items-center rounded-full border border-garis bg-kertas">
                  <button type="button" aria-label={`Kurangi ${product.name}`} onClick={() => setQty(product.slug, qty - 1)}
                    className="h-9 w-9 rounded-full hover:bg-krem">−</button>
                  <span className="w-7 text-center text-sm font-medium">{qty}</span>
                  <button type="button" aria-label={`Tambah ${product.name}`} disabled={qty >= MAX_QTY}
                    onClick={() => setQty(product.slug, qty + 1)} className="h-9 w-9 rounded-full hover:bg-krem disabled:opacity-40">+</button>
                </div>
                <p className="w-28 text-right font-medium">{rupiah(lineTotal)}</p>
                <button type="button" onClick={() => setQty(product.slug, 0)} aria-label={`Hapus ${product.name}`}
                  className="font-mono text-[11px] uppercase tracking-wider text-tanah-muda underline-offset-4 hover:text-lempung hover:underline">
                  Hapus
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="space-y-4 rounded-2xl border border-garis bg-kertas p-6 lg:sticky lg:top-24">
        <h2 className="font-serif text-2xl text-hutan">Ringkasan</h2>
        <div className="flex justify-between">
          <span className="text-tanah-muda">Subtotal · {cart.reduce((n, l) => n + l.qty, 0)} barang</span>
          <span className="font-medium">{rupiah(totals.subtotal)}</span>
        </div>
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-garis">
            <div className="h-full rounded-full bg-lempung transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-xs text-tanah-muda">
            {toFree > 0 ? <>Tambah {rupiah(toFree)} lagi untuk <strong className="text-tanah">gratis ongkir</strong> reguler.</> : <>Kamu dapat <strong className="text-hutan">gratis ongkir</strong> reguler.</>}
          </p>
        </div>
        <Link href="/checkout" className="block rounded-full bg-hutan py-3.5 text-center font-medium text-krem hover:bg-hutan-muda">
          Lanjut ke checkout
        </Link>
        <Link href="/#produk" className="block text-center text-sm text-tanah-muda hover:text-tanah">← Lanjut belanja</Link>
      </aside>
    </div>
  );
}
