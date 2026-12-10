import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { getOwner } from "@/lib/auth/session";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-6">
            <p className="font-bold">🛡️ Agent Firewall</p>
            <nav className="flex gap-4 text-sm text-slate-300">
              <Link href="/dashboard" className="hover:text-white">Ringkasan</Link>
              <Link href="/dashboard/kebijakan" className="hover:text-white">Kebijakan</Link>
              <Link href="/dashboard/audit" className="hover:text-white">Audit log</Link>
              <Link href="/" className="hover:text-white">Lihat toko ↗</Link>
            </nav>
          </div>
          <Suspense fallback={null}>
            <OwnerMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">{children}</main>
    </>
  );
}

async function OwnerMenu() {
  const owner = await getOwner();
  if (!owner) return null;
  return (
    <form action={logout} className="flex items-center gap-3 text-sm text-slate-300">
      <span>{owner.email}</span>
      <button className="rounded border border-slate-600 px-2 py-0.5 hover:bg-slate-800">Keluar</button>
    </form>
  );
}
