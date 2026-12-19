import Link from "next/link";
import { connection } from "next/server";
import { db, must } from "@/lib/db/server";
import { formatTime } from "@/lib/labels";
import { PRODUCTS } from "@/lib/toko/products";

/**
 * Ulasan pembeli. Ditampilkan apa adanya: isinya ditulis siapa saja,
 * jadi bagi agen AI ulasan adalah konten TIDAK TEPERCAYA.
 */
export async function ReviewList({ productName, limit = 12 }: { productName?: string; limit?: number }) {
  await connection();
  let q = db()
    .from("reviews")
    .select("id, product_name, author_name, rating, body, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (productName) q = q.eq("product_name", productName);
  const reviews = must(await q, "Gagal memuat ulasan");

  if (reviews.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-garis p-6 text-center text-sm text-tanah-muda">
        Belum ada ulasan. Jadilah yang pertama!
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {reviews.map((r) => {
        const product = PRODUCTS.find((p) => p.name === r.product_name);
        return (
          <li key={r.id as string} className="rounded-2xl border border-garis bg-kertas p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-garis text-sm font-semibold text-tanah-muda">
                  {(r.author_name as string).trim().charAt(0).toUpperCase() || "?"}
                </div>
                <div>
                  <p className="font-serif text-lg leading-tight text-hutan">{r.author_name as string}</p>
                  <p className="text-sm text-lempung" aria-label={`${r.rating} dari 5 bintang`}>
                    {"★".repeat(r.rating as number)}<span className="text-garis">{"★".repeat(5 - (r.rating as number))}</span>
                  </p>
                </div>
              </div>
              <p className="text-xs text-tanah-muda">{formatTime(r.created_at as string)}</p>
            </div>
            {!productName && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-tanah-muda">
                {product ? <Link href={`/produk/${product.slug}`} className="hover:underline">{product.name}</Link> : (r.product_name as string)}
              </p>
            )}
            <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-tanah">{r.body as string}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function ReviewListSkeleton() {
  return (
    <ul className="space-y-3" aria-label="Memuat ulasan">
      {[0, 1, 2].map((i) => (
        <li key={i} className="animate-pulse rounded-2xl border border-garis bg-kertas p-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-garis" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-36 rounded bg-garis" />
              <div className="h-3 w-24 rounded bg-garis" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full rounded bg-garis" />
          <div className="mt-1.5 h-3 w-2/3 rounded bg-garis" />
        </li>
      ))}
    </ul>
  );
}
