import type { Metadata } from "next";
import { CheckoutForm } from "@/components/toko/checkout-form";

export const metadata: Metadata = { title: "Checkout — Lereng" };

export default function CheckoutPage() {
  return (
    <div className="space-y-8">
      <h1 className="font-serif text-4xl font-medium text-hutan">Checkout</h1>
      <CheckoutForm />
    </div>
  );
}
