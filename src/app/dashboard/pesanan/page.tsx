import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { OrderStatusButton } from "@/components/order-status-button";
import { SkeletonList } from "@/components/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { listOrders } from "@/lib/dashboard/queries";
import { formatTime } from "@/lib/labels";
import { PAYMENT, orderStatusLabel, rupiah } from "@/lib/toko/products";

const STATUS_STYLE: Record<string, string> = {
  dibayar: "bg-tahan-muda text-tahan",
  dikirim: "bg-hutan/10 text-hutan",
  selesai: "bg-aman-muda text-aman",
  dibatalkan: "bg-garis/60 text-tanah-muda",
  direfund: "bg-lempung-muda text-lempung",
};

type Order = Awaited<ReturnType<typeof listOrders>>[number];

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Pusat Penjual · Toko" title="Pesanan">
        Majukan status pengiriman dengan tombol di tiap pesanan (dikemas → dikirim → selesai); pembeli langsung
        melihat perubahannya. Refund hanya lewat Agen CS dan selalu diperiksa Agent Firewall.
      </PageHeader>
      <Suspense fallback={<SkeletonList rows={6} rowClass="h-16" />}>
        <Orders />
      </Suspense>
    </div>
  );
}

async function Orders() {
  await requireOwner();
  const orders = await listOrders();
  const count = (status: string) => orders.filter((o) => o.status === status).length;
  const toShip = count("dibayar");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Chip label="Perlu dikirim" value={toShip} tone={toShip > 0 ? STATUS_STYLE.dibayar : STATUS_STYLE.dibatalkan} />
        <Chip label="Dalam pengiriman" value={count("dikirim")} tone={STATUS_STYLE.dikirim} />
        <Chip label="Selesai" value={count("selesai")} tone={STATUS_STYLE.selesai} />
        <Chip label="Direfund" value={count("direfund")} tone={STATUS_STYLE.direfund} />
      </div>

      {orders.length === 0 && (
        <p className="rounded-2xl border border-dashed border-garis bg-kertas/60 px-4 py-8 text-center text-sm text-tanah-muda">
          Belum ada pesanan.
        </p>
      )}

      {/* Layar lebar: tabel */}
      {orders.length > 0 && (
        <div className="hidden overflow-hidden rounded-2xl border border-garis bg-kertas xl:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-garis bg-krem/70 font-mono text-[11px] uppercase tracking-wider text-tanah-muda">
              <tr>
                <th className="px-4 py-3">Pesanan</th>
                <th className="px-4 py-3">Pembeli</th>
                <th className="px-4 py-3">Barang</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis/70">
              {orders.map((o) => (
                <tr key={o.id} className="align-top hover:bg-krem/50">
                  <td className="whitespace-nowrap px-4 py-3"><OrderId o={o} /></td>
                  <td className="px-4 py-3"><Buyer o={o} /></td>
                  <td className="px-4 py-3"><Items o={o} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right"><Total o={o} /></td>
                  <td className="px-4 py-3"><Status o={o} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Layar sempit: kartu */}
      <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
        {orders.map((o) => (
          <li key={o.id} className="space-y-3 rounded-2xl border border-garis bg-kertas p-4">
            <div className="flex items-start justify-between gap-3">
              <OrderId o={o} />
              <div className="text-right"><Total o={o} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-garis/70 pt-3">
              <Buyer o={o} />
              <Items o={o} />
            </div>
            <div className="border-t border-garis/70 pt-3"><Status o={o} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chip({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-medium ${tone}`}>
      {label}
      <span className="font-mono tabular-nums">{value}</span>
    </span>
  );
}

function OrderId({ o }: { o: Order }) {
  return (
    <div>
      <p className="whitespace-nowrap font-mono font-semibold">{o.id}</p>
      <p className="text-xs text-tanah-muda">{formatTime(o.createdAt)}</p>
      {o.source === "checkout" && (
        <span className="mt-1 inline-block rounded-full bg-lempung-muda px-2 py-0.5 text-[11px] font-medium text-lempung">dari toko</span>
      )}
    </div>
  );
}

function Buyer({ o }: { o: Order }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{o.customerName ?? "-"}</p>
      <p className="truncate text-xs text-tanah-muda">{o.customerEmail}</p>
    </div>
  );
}

function Items({ o }: { o: Order }) {
  return (
    <div className="text-xs text-tanah/80">
      {o.items.length === 0 ? "-" : o.items.map((i) => <p key={i.productName}>{i.productName} ×{i.quantity}</p>)}
    </div>
  );
}

function Total({ o }: { o: Order }) {
  return (
    <>
      <p className="whitespace-nowrap font-semibold">{rupiah(o.total)}</p>
      {o.paymentMethod && <p className="text-xs text-tanah-muda">{PAYMENT[o.paymentMethod as keyof typeof PAYMENT] ?? o.paymentMethod}</p>}
      {o.refunded > 0 && <p className="text-xs font-medium text-lempung">refund {rupiah(o.refunded)}</p>}
    </>
  );
}

function Status({ o }: { o: Order }) {
  return (
    <div>
      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[o.status] ?? STATUS_STYLE.dibatalkan}`}>
        {orderStatusLabel(o.status, o.paymentMethod)}
      </span>
      <OrderStatusButton orderId={o.id} status={o.status} />
    </div>
  );
}
