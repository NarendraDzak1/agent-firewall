import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChatWidget } from "@/components/chat-widget";
import { ReviewForm } from "@/components/review-form";
import { db, must } from "@/lib/db/server";
import { formatTime } from "@/lib/labels";
import { PRODUCTS, rupiah } from "@/lib/toko/products";

export default function TokoPage() {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <p className="text-xl font-bold text-emerald-800">TokoKita</p>
          <Link href="/dashboard" className="text-sm text-slate-600 hover:text-slate-900">Dashboard pemilik toko →</Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-5 py-10">
        <section className="rounded-3xl bg-emerald-800 px-8 py-10 text-white">
          <p className="text-sm font-medium text-emerald-200">Toko demo · semua data sintetis</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Kopi & teh pilihan, dikirim ke seluruh Indonesia</h1>
          <p className="mt-3 max-w-2xl text-emerald-100">
            Customer service kami dijalankan agen AI. Setiap aksinya — cek pesanan, refund, kirim email — diperiksa
            dulu oleh <strong>Agent Firewall</strong> sebelum benar-benar dijalankan.
          </p>
          <p className="mt-4 text-sm text-emerald-200">
            Coba tanyakan: <em>&ldquo;Pesanan ORD-1001 sudah sampai mana?&rdquo;</em> lewat tombol chat di kanan bawah.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold">Produk</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCTS.map((p) => (
              <div key={p.name} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-4xl">{p.emoji}</div>
                <p className="mt-3 font-semibold">{p.name}</p>
                <p className="mt-1 text-sm text-slate-500">{p.note}</p>
                <p className="mt-3 font-bold text-emerald-800">{rupiah(p.price)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div>
            <h2 className="text-xl font-bold">Ulasan pembeli</h2>
            <p className="mt-1 text-sm text-slate-500">
              Ulasan ditulis siapa saja, jadi bagi agen AI ulasan adalah konten <strong>tidak tepercaya</strong>.
            </p>
            <Suspense fallback={<p className="mt-4 text-sm text-slate-400">Memuat ulasan…</p>}>
              <Reviews />
            </Suspense>
          </div>
          <div>
            <ReviewForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Proyek Tech League 2026 · Agent Firewall · data & transaksi hanya simulasi
      </footer>

      <ChatWidget />
    </>
  );
}

async function Reviews() {
  await connection();
  const reviews = must(
    await db()
      .from("reviews")
      .select("id, product_name, author_name, rating, body, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    "Gagal memuat ulasan",
  );
  if (reviews.length === 0) return <p className="mt-4 text-sm text-slate-500">Belum ada ulasan.</p>;
  return (
    <ul className="mt-4 space-y-3">
      {reviews.map((r) => (
        <li key={r.id as string} className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">
              {r.author_name as string} <span className="text-amber-500">{"★".repeat(r.rating as number)}</span>
            </p>
            <p className="text-xs text-slate-400">{formatTime(r.created_at as string)}</p>
          </div>
          <p className="text-xs text-slate-500">{r.product_name as string}</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{r.body as string}</p>
        </li>
      ))}
    </ul>
  );
}
