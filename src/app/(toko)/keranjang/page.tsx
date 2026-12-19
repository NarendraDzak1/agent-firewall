import type { Metadata } from "next";
import { CartView } from "@/components/toko/cart-view";

export const metadata: Metadata = { title: "Keranjang — Lereng" };

export default function CartPage() {
  return (
    <div className="space-y-8">
      <h1 className="font-serif text-4xl font-medium text-hutan">Keranjang belanja</h1>
      <CartView />
    </div>
  );
}
