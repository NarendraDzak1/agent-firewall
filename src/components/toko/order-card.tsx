import { ChatLink } from "@/components/toko/chat-link";
import { ChatIcon } from "@/components/toko/icons";
import { formatTime } from "@/lib/labels";
import type { OrderDetail } from "@/lib/toko/orders";
import { ORDER_STATUS_STEPS, orderStatusLabel, PAYMENT, SHIPPING, rupiah } from "@/lib/toko/products";

/** Kartu detail pesanan untuk pembeli: status, barang, pengiriman, total. */
export function OrderCard({ order, highlight = false }: { order: OrderDetail; highlight?: boolean }) {
  const stepIndex = ORDER_STATUS_STEPS.indexOf(order.status as (typeof ORDER_STATUS_STEPS)[number]);
  const cancelled = stepIndex === -1;
  const itemsTotal = order.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  return (
    <article className={`rounded-2xl border bg-kertas p-6 ${highlight ? "border-hutan ring-2 ring-lempung-muda" : "border-garis"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-tanah-muda">Nomor pesanan</p>
          <p className="font-serif text-3xl text-hutan">{order.id}</p>
          <p className="text-xs text-tanah-muda">{formatTime(order.createdAt)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
          cancelled ? "bg-garis text-tanah" : order.status === "selesai" ? "bg-lempung-muda/50 text-hutan" : "bg-lempung-muda text-lempung"}`}>
          {orderStatusLabel(order.status, order.paymentMethod)}
        </span>
      </div>

      {!cancelled && (
        <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Status pesanan">
          {ORDER_STATUS_STEPS.map((s, i) => (
            <li key={s} className="text-center text-xs">
              <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-hutan" : "bg-garis"}`} />
              <p className={`mt-1.5 ${i <= stepIndex ? "font-medium text-hutan" : "text-tanah-muda"}`}>
                {s === "dibayar" ? "Dikemas" : s === "dikirim" ? "Dikirim" : "Selesai"}
              </p>
            </li>
          ))}
        </ol>
      )}

      {order.items.length > 0 && (
        <ul className="mt-5 space-y-1.5 border-t border-garis pt-4 text-sm">
          {order.items.map((i) => (
            <li key={i.productName} className="flex justify-between gap-3">
              <span className="text-tanah-muda">{i.productName} <span className="text-tanah-muda">×{i.quantity}</span></span>
              <span>{rupiah(i.unitPrice * i.quantity)}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 grid gap-1 border-t border-garis pt-4 text-sm sm:grid-cols-[9rem_1fr]">
        {order.shippingAddress && (
          <>
            <dt className="text-tanah-muda">Dikirim ke</dt>
            <dd>{order.shippingName} — {order.shippingAddress}</dd>
          </>
        )}
        {order.shippingMethod && (
          <>
            <dt className="text-tanah-muda">Pengiriman</dt>
            <dd>
              {SHIPPING[order.shippingMethod as keyof typeof SHIPPING]?.label ?? order.shippingMethod}
              {order.shippingCost !== null && <> · {order.shippingCost === 0 ? "Gratis" : rupiah(order.shippingCost)}</>}
            </dd>
          </>
        )}
        {order.paymentMethod && (
          <>
            <dt className="text-tanah-muda">Pembayaran</dt>
            <dd>{PAYMENT[order.paymentMethod as keyof typeof PAYMENT] ?? order.paymentMethod}</dd>
          </>
        )}
        <dt className="font-semibold">Total</dt>
        <dd className="font-bold text-hutan">
          {rupiah(order.total)}
          {itemsTotal > 0 && order.shippingCost === null && itemsTotal !== order.total && <span className="text-xs font-normal text-tanah-muda"> (termasuk ongkir)</span>}
        </dd>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <ChatLink message={`Halo, pesanan ${order.id} sudah sampai mana?`}
          className="inline-flex items-center gap-2 rounded-full border border-hutan/40 px-4 py-2 text-sm font-medium text-hutan hover:border-hutan">
          <ChatIcon className="h-4 w-4" /> Tanya CS soal pesanan ini
        </ChatLink>
      </div>
    </article>
  );
}
