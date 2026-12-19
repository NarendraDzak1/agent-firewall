import type { Metadata } from "next";
import { Suspense } from "react";
import { MyOrders } from "@/components/toko/my-orders";

export const metadata: Metadata = { title: "Pesanan saya — Lereng" };

export default function OrdersPage() {
  return (
    <div className="space-y-8">
      <h1 className="font-serif text-4xl font-medium text-hutan">Pesanan saya</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-garis bg-kertas" />}>
        <MyOrders />
      </Suspense>
    </div>
  );
}
