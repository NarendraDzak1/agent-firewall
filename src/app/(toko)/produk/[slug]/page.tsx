import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReviewForm } from "@/components/review-form";
import { BuyBox } from "@/components/toko/add-to-cart";
import { PackArt } from "@/components/toko/pack-art";
import { ReviewList, ReviewListSkeleton } from "@/components/toko/review-list";
import { FREE_SHIPPING_MIN, PRODUCTS, productBySlug, rupiah } from "@/lib/toko/products";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/produk/[slug]">): Promise<Metadata> {
  const product = productBySlug((await params).slug);
  return { title: product ? `${product.name} — Lereng` : "Produk tidak ditemukan — Lereng" };
}

export default function ProductPage({ params }: PageProps<"/produk/[slug]">) {
  // params dibaca di dalam Suspense agar navigasi antarproduk tetap instan.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid animate-pulse gap-10 pt-12 md:grid-cols-2 md:gap-14" aria-label="Memuat produk">
      <div className="aspect-[4/5] rounded-[2rem] bg-garis" />
      <div className="space-y-4 pt-4">
        <div className="h-3 w-24 rounded bg-garis" />
        <div className="h-12 w-3/4 rounded bg-garis" />
        <div className="h-6 w-1/2 rounded bg-garis" />
        <div className="h-24 w-full rounded-xl bg-garis" />
      </div>
    </div>
  );
}

async function ProductContent({ params }: { params: PageProps<"/produk/[slug]">["params"] }) {
  const product = productBySlug((await params).slug);
  if (!product) notFound();
  const related = PRODUCTS.filter((p) => p.slug !== product.slug && p.category === product.category)
    .concat(PRODUCTS.filter((p) => p.slug !== product.slug && p.category !== product.category))
    .slice(0, 4);

  return (
    <div className="space-y-20">
      <nav className="font-mono text-[11px] uppercase tracking-widest text-tanah-muda" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-tanah">Beranda</Link> <span aria-hidden>/</span>{" "}
        <Link href="/#produk" className="hover:text-tanah">{product.category}</Link> <span aria-hidden>/</span>{" "}
        <span className="text-tanah">{product.short}</span>
      </nav>

      <section className="grid gap-10 md:grid-cols-2 md:gap-14">
        <div className="space-y-3">
          <PackArt product={product} size="lg" className="aspect-[4/5] rounded-[2rem]" />
          {!product.photo && (
            <div className="grid grid-cols-2 gap-3">
              {["/foto/biji-karung-putih.jpg", "/foto/biji-kemasan-perak.jpg"].map((src) => (
                <div key={src} className="relative aspect-square overflow-hidden rounded-2xl">
                  <Image src={src} alt="Biji kopi sangrai" fill sizes="(min-width: 768px) 270px, 50vw" className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col">
          <p className="font-mono text-xs uppercase tracking-widest text-lempung">{product.category}</p>
          <h1 className="mt-3 font-serif text-4xl font-medium leading-tight text-hutan sm:text-5xl">{product.name}</h1>
          <p className="mt-3 font-serif text-xl italic text-tanah-muda">{product.note}</p>
          <p className="mt-6 text-3xl font-medium">{rupiah(product.price)}</p>

          <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-garis bg-garis">
            {product.facts.map((f, i) => (
              <div key={f} className="bg-kertas px-3 py-3">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-tanah-muda">{["Asal / ukuran", "Detail", "Catatan"][i]}</dt>
                <dd className="mt-1 text-sm font-medium">{f}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 leading-relaxed text-tanah-muda">{product.description}</p>

          <div className="mt-8 border-t border-garis pt-6">
            <BuyBox slug={product.slug} />
          </div>
          <ul className="mt-6 space-y-1 font-mono text-[11px] uppercase tracking-wider text-tanah-muda">
            <li>— Gratis ongkir reguler min. {rupiah(FREE_SHIPPING_MIN)}</li>
            <li>— Pesanan sebelum 15.00 WIB dikemas hari itu juga</li>
          </ul>
        </div>
      </section>

      <section className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-tanah-muda">● Ulasan</p>
          <h2 className="mt-3 font-serif text-3xl font-medium text-hutan">Kata yang sudah mencoba</h2>
          <div className="mt-6">
            <Suspense fallback={<ReviewListSkeleton />}>
              <ReviewList productName={product.name} />
            </Suspense>
          </div>
        </div>
        <div className="lg:sticky lg:top-24">
          <ReviewForm productName={product.name} />
        </div>
      </section>

      <section>
        <h2 className="font-serif text-3xl font-medium text-hutan">Teman <em className="text-lempung">seduh</em></h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {related.map((p) => (
            <Link key={p.slug} href={`/produk/${p.slug}`} className="group">
              <div className="overflow-hidden rounded-2xl">
                <PackArt product={p} className="aspect-square transition duration-500 group-hover:scale-[1.03]" />
              </div>
              <p className="mt-3 font-serif text-hutan group-hover:text-lempung">{p.name}</p>
              <p className="text-sm text-tanah-muda">{rupiah(p.price)}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
