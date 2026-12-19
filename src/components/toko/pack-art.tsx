import Image from "next/image";
import type { Product } from "@/lib/toko/products";
import { BagLabel } from "@/components/toko/bag-label";

/**
 * Gambar produk Lereng.
 * - Kopi: foto kantong kraft polos (Unsplash) + label "Lereng" yang ditempel lewat kode,
 *   jadi setiap jenis kopi punya label sendiri tanpa perlu foto terpisah.
 * - Produk lain: foto produknya masing-masing (lihat public/foto/KREDIT.md).
 */
type Size = "sm" | "md" | "lg";

const SIZES: Record<Size, string> = {
  sm: "120px",
  md: "(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw",
  lg: "(min-width: 768px) 560px, 100vw",
};

function KraftBag({ product, size }: { product: Product; size: Size }) {
  return (
    <div className="absolute inset-y-0 left-1/2 aspect-[3/2] h-full -translate-x-[40.8%]">
      <Image src="/foto/kantong-kraft.jpg" alt="" fill sizes={SIZES[size]} className="object-cover" priority={size === "lg"} />
      <BagLabel product={product} />
    </div>
  );
}

export function PackArt({ product, size = "md", className = "" }: { product: Product; size?: Size; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-[#efe6d6] ${className}`}>
      {product.photo ? (
        <Image src={product.photo} alt={product.name} fill sizes={SIZES[size]} className="object-cover" priority={size === "lg"} />
      ) : (
        <KraftBag product={product} size={size} />
      )}
    </div>
  );
}
