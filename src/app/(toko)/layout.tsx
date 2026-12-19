import type { Metadata } from "next";
import Link from "next/link";
import { ChatWidget } from "@/components/chat-widget";
import { ChatLink } from "@/components/toko/chat-link";
import { Wordmark } from "@/components/toko/icons";
import { StoreHeader } from "@/components/toko/store-header";

export const metadata: Metadata = {
  title: "Lereng — Kopi dari lereng Nusantara",
  description: "Biji kopi, teh, dan alat seduh dari lereng-lereng Nusantara. Toko demo dengan CS berbasis AI yang dijaga Agent Firewall.",
};

export default function TokoLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-kertas-tekstur flex min-h-full flex-1 flex-col text-tanah">
      <div className="bg-hutan px-5 py-1.5 text-center font-mono text-[11px] uppercase tracking-widest text-krem/80">
        Toko demo · produk, pesanan & pembayaran hanya simulasi — jangan masukkan data pribadi asli
      </div>
      <StoreHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>

      {/* pb-24 di layar kecil: beri ruang agar tombol chat tidak menutupi footer. */}
      <footer className="bg-hutan px-5 pb-24 pt-14 text-krem sm:pb-10">
        <div className="mx-auto grid max-w-6xl gap-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Wordmark className="text-krem" />
            <p className="mt-4 max-w-xs font-serif text-lg italic leading-snug text-krem/90">
              Dari lereng-lereng Nusantara, untuk pagimu.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-lumut">Bantuan</p>
            <ul className="mt-3 space-y-2 text-krem/80">
              <li><Link href="/pesanan" className="hover:text-krem">Lacak pesanan</Link></li>
              <li><ChatLink className="hover:text-krem">Chat customer service</ChatLink></li>
              <li>Pengembalian dana setelah verifikasi</li>
            </ul>
          </div>
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-lumut">Belanja</p>
            <ul className="mt-3 space-y-2 text-krem/80">
              <li><Link href="/#produk" className="hover:text-krem">Semua produk</Link></li>
              <li>Gratis ongkir reguler min. Rp300.000</li>
              <li>Disangrai setiap minggu</li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-krem/15 pt-5 font-mono text-[11px] uppercase tracking-wider text-krem/50">
          <p>© 2026 Lereng · Proyek Tech League 2026 · data sintetis</p>
          <Link href="/dashboard" className="hover:text-krem">Pusat Penjual</Link>
        </div>
      </footer>

      <ChatWidget />
    </div>
  );
}
