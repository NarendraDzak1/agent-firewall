"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { trackOrder } from "@/app/(toko)/actions";
import { CheckIcon } from "@/components/toko/icons";
import { OrderCard } from "@/components/toko/order-card";
import { forgetLegacyOrders, takeJustPlacedOrder } from "@/lib/toko/local-store";
import type { OrderDetail } from "@/lib/toko/orders";

const FIELD = "mt-1 w-full rounded-lg border border-garis bg-kertas px-3 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda";

/**
 * Halaman "Pesanan saya" tanpa akun: pesanan HANYA tampil setelah nomor pesanan
 * dan email yang cocok dimasukkan. Tidak ada daftar pesanan yang disimpan di
 * perangkat, jadi orang lain yang memakai perangkat yang sama tidak bisa melihatnya.
 *
 * Pengecualian: tepat setelah checkout, pesanan baru langsung ditampilkan sekali
 * (nomor + email dititipkan sebentar di tab yang sama, lalu langsung dihapus).
 */
export function MyOrders() {
  const newOrderId = useSearchParams().get("baru");
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const resultRef = useRef<HTMLDivElement>(null);

  function lookup(id: string, mail: string) {
    setError(null);
    setOrder(null);
    startTransition(async () => {
      const result = await trackOrder(id, mail);
      if (!result.ok) return setError(result.message);
      setOrder(result.order);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    });
  }

  useEffect(() => {
    // Bersihkan daftar pesanan versi lama yang dulu disimpan di perangkat.
    forgetLegacyOrders();
    const justPlaced = takeJustPlacedOrder();
    if (justPlaced && justPlaced.orderId === newOrderId) {
      // sessionStorage hanya ada di browser (tidak saat render server), jadi dibaca sekali di sini.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrderId(justPlaced.orderId);
      setEmail(justPlaced.email);
      lookup(justPlaced.orderId, justPlaced.email);
    } else if (newOrderId) {
      setOrderId(newOrderId);
    }
    // Hanya sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    lookup(orderId, email);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {newOrderId && (
        <div className="rounded-[2rem] bg-hutan p-8 text-krem" role="status">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lempung text-white"><CheckIcon /></span>
          <p className="mt-4 font-serif text-3xl">Terima kasih, <em>pesananmu kami terima.</em></p>
          <p className="mt-1 text-krem/80">
            Nomor pesanan <span className="font-mono font-bold text-krem">{newOrderId}</span>. Simpan nomor ini: untuk melihat pesanan
            lagi nanti, masukkan nomor ini dan email yang kamu pakai.
          </p>
        </div>
      )}

      <form onSubmit={submit} className="rounded-2xl border border-garis bg-kertas p-6">
        <h2 className="font-serif text-2xl text-hutan">Lacak pesanan</h2>
        <p className="mt-1 text-sm text-tanah-muda">
          Masukkan nomor pesanan dan email yang dipakai saat memesan. Demi privasi, nama dan alamat ditampilkan sebagian.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block text-sm">
            <span className="font-medium text-tanah">Nomor pesanan</span>
            <input value={orderId} onChange={(e) => setOrderId(e.target.value)} name="orderId" required
              placeholder="ORD-48213957" className={`${FIELD} font-mono uppercase`} />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-tanah">Email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} name="email" type="email" required
              placeholder="email@contoh.example" className={FIELD} />
          </label>
          <button disabled={pending} className="rounded-full bg-hutan px-6 py-2.5 text-sm font-medium text-krem hover:bg-hutan-muda disabled:opacity-50">
            {pending ? "Mencari…" : "Lacak"}
          </button>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
      </form>

      <div ref={resultRef} className="scroll-mt-24">
        {pending && <div className="h-64 animate-pulse rounded-2xl border border-garis bg-kertas" aria-label="Mencari pesanan" />}
        {!pending && order && <OrderCard order={order} highlight={order.id === newOrderId} />}
      </div>
    </div>
  );
}
