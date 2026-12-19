"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { checkout } from "@/app/(toko)/actions";
import { clearCart, rememberJustPlacedOrder, useCart } from "@/lib/toko/local-store";
import { PAYMENT, SHIPPING, priceCart, rupiah, type PaymentMethod, type ShippingMethod } from "@/lib/toko/products";

const FIELD = "mt-1 w-full rounded-lg border border-garis bg-kertas px-3 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda";

export function CheckoutForm() {
  const router = useRouter();
  const cart = useCart();
  const [shipping, setShipping] = useState<ShippingMethod>("reguler");
  const [payment, setPayment] = useState<PaymentMethod>("transfer");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const totals = priceCart(cart, shipping);

  if (totals.lines.length === 0 && !pending) {
    return (
      <div className="rounded-3xl border border-dashed border-garis bg-kertas p-12 text-center">
        <p className="font-serif text-2xl text-hutan">Keranjangmu kosong</p>
        <Link href="/#produk" className="mt-4 inline-block rounded-full bg-hutan px-6 py-2.5 font-medium text-krem">Mulai belanja</Link>
      </div>
    );
  }

  // onSubmit (bukan form action) supaya isian tidak dikosongkan React saat checkout gagal.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await checkout({
        cart,
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? ""),
        address: String(form.get("address") ?? ""),
        shipping,
        payment,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      rememberJustPlacedOrder({ orderId: result.orderId, email: result.email });
      clearCart();
      router.push(`/pesanan?baru=${encodeURIComponent(result.orderId)}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <fieldset className="rounded-2xl border border-garis bg-kertas p-6">
          <legend className="px-1 font-serif text-xl text-hutan">1. Alamat pengiriman</legend>
          <p className="font-mono text-[11px] uppercase tracking-wider text-lempung">Toko demo — gunakan data contoh, bukan data pribadi asli.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-tanah">Nama penerima</span>
              <input name="name" required minLength={2} maxLength={60} autoComplete="name" placeholder="mis. Budi Contoh" className={FIELD} />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-tanah">Nomor HP</span>
              <input name="phone" required inputMode="tel" pattern="[0-9+\-\s]{8,20}" autoComplete="tel" placeholder="0812-0000-0000" className={FIELD} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-tanah">Email</span>
              <input name="email" type="email" required maxLength={100} autoComplete="email" placeholder="budi@contoh.example" className={FIELD} />
              <span className="mt-1 block text-xs text-tanah-muda">Dipakai untuk melacak pesanan.</span>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-tanah">Alamat lengkap</span>
              <textarea name="address" required minLength={10} maxLength={300} rows={3} autoComplete="street-address"
                placeholder="Nama jalan, nomor rumah, kecamatan, kota, kode pos" className={FIELD} />
            </label>
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-garis bg-kertas p-6">
          <legend className="px-1 font-serif text-xl text-hutan">2. Pengiriman</legend>
          <div className="mt-1 grid gap-3 sm:grid-cols-2">
            {(Object.keys(SHIPPING) as ShippingMethod[]).map((m) => {
              const cost = priceCart(cart, m).shippingCost;
              return (
                <label key={m} className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 p-4 text-sm transition ${
                  shipping === m ? "border-hutan bg-lempung-muda/50" : "border-garis hover:border-garis"}`}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="shipping" checked={shipping === m} onChange={() => setShipping(m)} className="accent-[#1f3a2d]" />
                    {SHIPPING[m].label}
                  </span>
                  <span className="font-semibold">{cost === 0 ? "Gratis" : rupiah(cost)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-garis bg-kertas p-6">
          <legend className="px-1 font-serif text-xl text-hutan">3. Pembayaran</legend>
          <div className="mt-1 grid gap-3 sm:grid-cols-3">
            {(Object.keys(PAYMENT) as PaymentMethod[]).map((m) => (
              <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 text-sm transition ${
                payment === m ? "border-hutan bg-lempung-muda/50" : "border-garis hover:border-garis"}`}>
                <input type="radio" name="payment" checked={payment === m} onChange={() => setPayment(m)} className="accent-[#1f3a2d]" />
                {PAYMENT[m]}
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-tanah-muda">Pembayaran di toko demo ini hanya simulasi: tidak ada uang yang ditarik.</p>
        </fieldset>
      </div>

      <aside className="space-y-3 rounded-2xl border border-garis bg-kertas p-6 lg:sticky lg:top-24">
        <h2 className="font-serif text-2xl text-hutan">Ringkasan pesanan</h2>
        <ul className="space-y-2 text-sm">
          {totals.lines.map(({ product, qty, lineTotal }) => (
            <li key={product.slug} className="flex justify-between gap-3">
              <span className="min-w-0 text-tanah-muda">{product.name} <span className="text-tanah-muda">×{qty}</span></span>
              <span className="shrink-0">{rupiah(lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-garis pt-3 text-sm">
          <div className="flex justify-between"><span className="text-tanah-muda">Subtotal</span><span>{rupiah(totals.subtotal)}</span></div>
          <div className="flex justify-between">
            <span className="text-tanah-muda">Ongkos kirim</span>
            <span>{totals.shippingCost === 0 ? "Gratis" : rupiah(totals.shippingCost)}</span>
          </div>
          <div className="flex justify-between pt-1 text-base font-bold">
            <span>Total</span><span className="text-hutan">{rupiah(totals.total)}</span>
          </div>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        <button disabled={pending}
          className="w-full rounded-full bg-hutan py-3.5 font-medium text-krem hover:bg-hutan-muda disabled:opacity-60">
          {pending ? "Memproses pesanan…" : `Bayar ${rupiah(totals.total)}`}
        </button>
        <Link href="/keranjang" className="block text-center text-sm text-tanah-muda hover:text-tanah">← Kembali ke keranjang</Link>
      </aside>
    </form>
  );
}
