import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Agent Firewall</p>
        <h1 className="mt-1 text-2xl font-bold">Dashboard pemilik toko</h1>
        <p className="mt-2 text-sm text-slate-600">
          Tinjau aksi agen AI yang ditahan, atur kebijakan, dan lihat audit log.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          <Link href="/" className="underline">← Kembali ke toko</Link>
        </p>
      </div>
    </main>
  );
}
