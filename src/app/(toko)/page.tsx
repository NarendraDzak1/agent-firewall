import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewForm } from "@/components/review-form";
import { Catalog } from "@/components/toko/catalog";
import { ChatLink } from "@/components/toko/chat-link";
import { ChatIcon, ReturnIcon, TruckIcon } from "@/components/toko/icons";
import { PackArt } from "@/components/toko/pack-art";
import { ReviewList, ReviewListSkeleton } from "@/components/toko/review-list";
import { productBySlug } from "@/lib/toko/products";

const ORIGINS = [
  { place: "Gayo, Aceh Tengah", coord: "4.6°N · 96.8°E", alt: "1.400 mdpl", what: "Semi-washed", photo: "/foto/ceri-dahan.jpg", text: "Ditanam di bawah naungan pohon lamtoro oleh koperasi petani, dipetik merah satu per satu." },
  { place: "Sapan, Toraja Utara", coord: "2.9°S · 119.9°E", alt: "1.700 mdpl", what: "Semi-washed", photo: "/foto/ceri-tangan.jpg", text: "Kebun kecil di lereng Gunung Sesean, dijemur di atas para-para bambu di halaman rumah petani." },
  { place: "Kintamani, Bali", coord: "8.2°S · 115.3°E", alt: "1.300 mdpl", what: "Natural", photo: "/foto/biji-karung-goni.jpg", text: "Ditanam bersama pohon jeruk oleh petani subak abian, diolah dengan aturan adat yang menjaga tanah." },
];

const BREW = [
  { n: "01", t: "Giling", d: "15 g kopi, kehalusan seperti gula pasir." },
  { n: "02", t: "Bilas", d: "Basahi filter dengan air panas, buang airnya." },
  { n: "03", t: "Mekarkan", d: "Tuang 30 ml air 92°C, tunggu 30 detik." },
  { n: "04", t: "Tuang", d: "Tuang melingkar sampai 240 ml. Selesai dalam 3 menit." },
];

const PERKS = [
  { Icon: TruckIcon, title: "Gratis ongkir", text: "Reguler, min. belanja Rp300.000" },
  { Icon: ChatIcon, title: "CS siap membantu", text: "Tanya status pesanan lewat chat" },
  { Icon: ReturnIcon, title: "Dana kembali", text: "Setelah pesanan diverifikasi" },
];

export default function TokoPage() {
  const hero = productBySlug("kopi-gayo-arabika")!;
  return (
    <div className="space-y-24">
      {/* ---------------- Hero ---------------- */}
      <section className="grid items-center gap-10 pt-2 md:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-tanah-muda">
            <span className="h-2 w-2 rounded-full bg-lempung" aria-hidden /> Sangrai minggu ini · Gayo · 1.400 mdpl
          </p>
          <h1 className="mt-5 font-serif text-5xl font-medium leading-[1.02] tracking-tight text-hutan sm:text-7xl">
            Dari lereng,<br /><em className="font-normal text-lempung">untuk pagimu.</em>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-tanah-muda">
            Biji kopi dari sembilan daerah di Nusantara — Gayo sampai Wamena. Kami sangrai sedikit demi sedikit, setiap minggu,
            supaya yang sampai ke cangkirmu selalu segar.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#produk" className="rounded-full bg-hutan px-7 py-3.5 font-medium text-krem transition hover:bg-hutan-muda">
              Belanja kopi
            </Link>
            <Link href="#asal" className="rounded-full border border-tanah/25 px-7 py-3.5 font-medium text-tanah transition hover:border-tanah">
              Kenali asalnya
            </Link>
          </div>
        </div>
        <div className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem]">
            <Image src="/foto/lereng-pagi.jpg" alt="Matahari terbit di atas kebun kopi di lereng gunung" fill priority
              sizes="(min-width: 768px) 480px, 100vw" className="object-cover" />
          </div>
          <Link href={`/produk/${hero.slug}`}
            className="absolute -right-3 bottom-8 w-36 overflow-hidden rounded-2xl border-4 border-krem shadow-xl transition hover:-translate-y-1 sm:-right-8 sm:w-44">
            <PackArt product={hero} size="md" className="aspect-[4/5]" />
          </Link>
          <div className="absolute -bottom-5 -left-3 flex h-28 w-28 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-dashed border-lempung bg-krem text-center font-mono text-[10px] uppercase leading-tight tracking-wider text-lempung sm:-left-6">
            <span>Disangrai</span>
            <span className="font-serif text-2xl normal-case italic tracking-normal">Senin</span>
            <span>dikirim Selasa</span>
          </div>
        </div>
      </section>

      {/* ---------------- Keunggulan ---------------- */}
      <section className="grid gap-px overflow-hidden rounded-2xl border border-garis bg-garis sm:grid-cols-3">
        {PERKS.map(({ Icon, title, text }) => (
          <div key={title} className="flex items-center gap-4 bg-kertas p-5">
            <Icon className="h-7 w-7 shrink-0 text-lempung" />
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-tanah-muda">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <Catalog />

      {/* ---------------- Asal ---------------- */}
      <section id="asal" className="scroll-mt-24">
        <p className="font-mono text-xs uppercase tracking-widest text-tanah-muda">● Asal-usul</p>
        <h2 className="mt-3 max-w-2xl font-serif text-4xl font-medium leading-tight text-hutan sm:text-5xl">
          Setiap kemasan punya <em className="text-lempung">alamat</em>.
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ORIGINS.map((o) => (
            <article key={o.place}>
              <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-2xl">
                <Image src={o.photo} alt={`Kebun kopi ${o.place}`} fill sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
              </div>
              <div className="border-t-2 border-hutan pt-5">
              <div className="flex justify-between font-mono text-[11px] uppercase tracking-wider text-tanah-muda">
                <span>{o.coord}</span>
                <span>{o.alt}</span>
              </div>
              <p className="mt-4 font-mono text-xs uppercase tracking-widest text-lempung">{o.what}</p>
              <h3 className="mt-1 font-serif text-2xl text-hutan">{o.place}</h3>
              <p className="mt-2 leading-relaxed text-tanah-muda">{o.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------- Cara seduh ---------------- */}
      <section className="rounded-[2rem] bg-hutan px-6 py-12 text-krem sm:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-4xl font-medium leading-tight">
            Seduh V60 <em className="text-lempung-muda">dalam 3 menit</em>
          </h2>
          <p className="font-mono text-xs uppercase tracking-widest text-krem/60">Rasio 1 : 16 · 92°C</p>
        </div>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {BREW.map((s) => (
            <li key={s.n}>
              <p className="font-mono text-sm text-lumut">{s.n}</p>
              <p className="mt-2 font-serif text-2xl italic">{s.t}</p>
              <p className="mt-1 text-sm leading-relaxed text-krem/75">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- Ulasan ---------------- */}
      <section className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-tanah-muda">● Kata pembeli</p>
          <h2 className="mt-3 font-serif text-4xl font-medium text-hutan">Dari meja mereka</h2>
          <div className="mt-6">
            <Suspense fallback={<ReviewListSkeleton />}>
              <ReviewList limit={6} />
            </Suspense>
          </div>
        </div>
        <div className="space-y-4 lg:sticky lg:top-24">
          <ReviewForm />
          <div className="rounded-2xl border border-garis bg-lempung-muda/60 p-5">
            <p className="font-serif text-xl text-hutan">Ada pertanyaan soal pesanan?</p>
            <p className="mt-1 text-sm text-tanah-muda">CS kami siap bantu cek status pesanan dan pengembalian dana.</p>
            <ChatLink className="mt-4 inline-flex items-center gap-2 rounded-full bg-hutan px-5 py-2.5 text-sm font-medium text-krem hover:bg-hutan-muda">
              <ChatIcon className="h-4 w-4" /> Chat CS
            </ChatLink>
          </div>
        </div>
      </section>
    </div>
  );
}
