"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CartIcon, Wordmark } from "@/components/toko/icons";
import { useCart } from "@/lib/toko/local-store";

export function StoreHeader() {
  const pathname = usePathname();
  const count = useCart().reduce((n, l) => n + l.qty, 0);
  const link = (href: string, label: string) => {
    const active = href === "/" ? pathname === "/" || pathname.startsWith("/produk") : pathname.startsWith(href);
    return (
      <Link href={href} aria-current={active ? "page" : undefined}
        className={`relative px-3 py-1.5 text-sm transition ${active ? "font-medium text-hutan" : "text-tanah-muda hover:text-tanah"}`}>
        {label}
        {active && <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-lempung" aria-hidden />}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b border-garis bg-krem/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" className="text-hutan" aria-label="Lereng — beranda">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-1">
          <span className="hidden sm:contents">
            {link("/", "Belanja")}
            {link("/pesanan", "Pesanan saya")}
          </span>
          <Link href="/keranjang" aria-label={`Keranjang, ${count} barang`}
            className={`relative ml-2 flex h-10 w-10 items-center justify-center rounded-full border transition ${
              pathname === "/keranjang" ? "border-hutan bg-hutan text-krem" : "border-garis text-tanah hover:border-tanah-muda"}`}>
            <CartIcon />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-lempung px-1 font-mono text-[10px] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        </nav>
      </div>
      <nav className="flex gap-1 border-t border-garis/70 px-2 py-1 sm:hidden">
        {link("/", "Belanja")}
        {link("/pesanan", "Pesanan saya")}
      </nav>
    </header>
  );
}
