"use client";

import { useActionState } from "react";
import { advanceOrderStatus, type ActionState } from "@/app/dashboard/actions";

const NEXT_LABEL: Record<string, string> = {
  dibayar: "Tandai dikirim",
  dikirim: "Tandai selesai",
};

/** Tombol pemilik untuk memajukan status pesanan satu langkah. */
export function OrderStatusButton({ orderId, status }: { orderId: string; status: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(advanceOrderStatus, {});
  const label = NEXT_LABEL[status];
  if (!label) return null;
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="from" value={status} />
      <button
        disabled={pending}
        className="whitespace-nowrap rounded-full border border-garis bg-kertas px-2.5 py-1 text-xs font-medium text-tanah hover:border-hutan/40 hover:bg-krem disabled:opacity-50"
      >
        {pending ? "Menyimpan…" : `${label} →`}
      </button>
      {state.ok === false && <p className="mt-1 text-xs text-blokir">{state.message}</p>}
    </form>
  );
}
