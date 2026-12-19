import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { ShieldIcon, Wordmark } from "@/components/toko/icons";

export default function LoginPage() {
  return (
    <main className="bg-kertas-tekstur flex flex-1 items-center justify-center p-6 text-tanah">
      <div className="w-full max-w-sm">
        <div className="text-center text-hutan">
          <Wordmark />
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-tanah-muda">Pusat Penjual</p>
        </div>
        <div className="mt-6 rounded-[2rem] border border-garis bg-kertas p-8">
          <h1 className="font-serif text-3xl font-medium text-hutan">Masuk</h1>
          <p className="mt-2 text-sm text-tanah-muda">
            Kelola pesanan, tinjau aksi agen AI yang ditahan, dan atur kebijakan keamanan toko.
          </p>
          <div className="mt-6">
            <LoginForm />
          </div>
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-tanah-muda">
          <ShieldIcon className="h-4 w-4 text-aman" />
          Dilindungi Agent Firewall
        </p>
        <p className="mt-6 text-center text-sm text-tanah-muda">
          <Link href="/" className="underline underline-offset-2 hover:text-hutan">← Kembali ke toko</Link>
        </p>
      </div>
    </main>
  );
}
