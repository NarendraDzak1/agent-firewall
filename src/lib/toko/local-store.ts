"use client";

import { useSyncExternalStore } from "react";
import { MAX_QTY, productBySlug, type CartLine } from "@/lib/toko/products";

/**
 * Penyimpanan di browser (localStorage) untuk keranjang belanja.
 * Tidak ada akun pembeli: seperti checkout tamu di
 * banyak toko online, pesanan dilihat lewat nomor pesanan + email.
 * useSyncExternalStore menjaga semua komponen (badge keranjang, halaman
 * keranjang, checkout) tetap sinkron, juga antar-tab.
 */

function createStore<T>(key: string, fallback: T, sanitize: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined;
  let cachedValue: T = fallback;

  function read(): T {
    const raw = window.localStorage.getItem(key);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = raw ? sanitize(JSON.parse(raw)) : fallback;
      } catch {
        cachedValue = fallback;
      }
    }
    return cachedValue;
  }

  function write(value: T) {
    window.localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => e.key === key && listener();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback);
  }

  return { read, write, useValue };
}

// ---------------------------------------------------------------------
// Keranjang
// ---------------------------------------------------------------------
const EMPTY_CART: CartLine[] = [];

const cartStore = createStore<CartLine[]>("lereng-keranjang", EMPTY_CART, (raw) =>
  Array.isArray(raw)
    ? raw
        .filter((l) => l && typeof l.slug === "string" && productBySlug(l.slug) && Number.isInteger(l.qty))
        .map((l) => ({ slug: l.slug as string, qty: Math.min(MAX_QTY, Math.max(1, l.qty as number)) }))
    : EMPTY_CART,
);

export const useCart = cartStore.useValue;

export function addToCart(slug: string, qty = 1) {
  const cart = cartStore.read();
  const existing = cart.find((l) => l.slug === slug);
  cartStore.write(
    existing
      ? cart.map((l) => (l.slug === slug ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l))
      : [...cart, { slug, qty: Math.min(MAX_QTY, qty) }],
  );
}

export function setQty(slug: string, qty: number) {
  const cart = cartStore.read();
  cartStore.write(
    qty <= 0 ? cart.filter((l) => l.slug !== slug) : cart.map((l) => (l.slug === slug ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)),
  );
}

export function clearCart() {
  cartStore.write(EMPTY_CART);
}

// ---------------------------------------------------------------------
// Pesanan yang BARU SAJA dibuat (tanpa akun, tanpa daftar pesanan di perangkat)
// Checkout menitipkan nomor + email di sessionStorage (hanya tab ini), lalu
// halaman "Pesanan saya" mengambilnya SEKALI untuk langsung menampilkan pesanan
// dan segera menghapusnya. Setelah itu pesanan hanya bisa dilihat lewat formulir lacak.
// ---------------------------------------------------------------------
const JUST_PLACED_KEY = "lereng-pesanan-baru";

export function rememberJustPlacedOrder(order: { orderId: string; email: string }) {
  window.sessionStorage.setItem(JUST_PLACED_KEY, JSON.stringify(order));
}

export function takeJustPlacedOrder(): { orderId: string; email: string } | null {
  const raw = window.sessionStorage.getItem(JUST_PLACED_KEY);
  window.sessionStorage.removeItem(JUST_PLACED_KEY);
  try {
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o.orderId === "string" && typeof o.email === "string" ? o : null;
  } catch {
    return null;
  }
}

/** Versi sebelumnya menyimpan daftar pesanan di perangkat; hapus sisa datanya. */
export function forgetLegacyOrders() {
  window.localStorage.removeItem("lereng-pesanan");
}

// ---------------------------------------------------------------------
// Buka chat CS dari mana saja (mis. tombol "Tanya CS" di halaman pesanan)
// ---------------------------------------------------------------------
export const OPEN_CHAT_EVENT = "lereng:buka-chat";

export function openChat(message?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { message } }));
}
