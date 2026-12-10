/** Katalog produk demo (data sintetis). */
export const PRODUCTS = [
  { name: "Kopi Gayo Arabika 250g", price: 95000, emoji: "☕", note: "Biji kopi sangrai medium dari Aceh Tengah." },
  { name: "Tumbler Stainless 500ml", price: 149000, emoji: "🥤", note: "Menjaga minuman dingin hingga 12 jam." },
  { name: "Teh Melati Premium 100g", price: 45000, emoji: "🍵", note: "Teh hijau wangi melati, seduh 3 menit." },
  { name: "Gula Aren Cair 500ml", price: 38000, emoji: "🍯", note: "Pemanis alami untuk kopi susu kekinian." },
] as const;

export function rupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}
