import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { DashboardNav } from "@/components/dashboard-nav";
import { LogoutIcon, ShieldIcon, Wordmark } from "@/components/toko/icons";
import { getOwner } from "@/lib/auth/session";

/**
 * Pusat Penjual Lereng: satu keluarga visual dengan toko (palet hutan/krem,
 * judul serif). Agent Firewall tampil sebagai fitur keamanan toko.
 */
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-full flex-1 bg-krem text-tanah">
      {/* Sidebar — layar lebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-hutan px-4 py-6 text-krem lg:flex">
        <Brand />
        <div className="mt-8 flex-1">
          <DashboardNav orientation="vertical" />
        </div>
        <FirewallBadge />
        <Suspense fallback={null}>
          <OwnerMenu />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Bar atas — HP & tablet */}
        <header className="sticky top-0 z-30 bg-hutan px-5 pb-2 pt-3 text-krem lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Brand />
            <Suspense fallback={null}>
              <OwnerMenu compact />
            </Suspense>
          </div>
          <div className="mt-2">
            <DashboardNav orientation="horizontal" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="block" aria-label="Pusat Penjual Lereng">
      <Wordmark />
      <span className="mt-0.5 block pl-9 font-mono text-[10px] uppercase tracking-[0.2em] text-krem/60">Pusat Penjual</span>
    </Link>
  );
}

function FirewallBadge() {
  return (
    <div className="mb-4 rounded-xl border border-krem/15 bg-krem/5 p-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldIcon className="h-4.5 w-4.5 text-lumut" />
        Agent Firewall aktif
      </p>
      <p className="mt-1 text-xs leading-relaxed text-krem/60">
        Setiap aksi agen AI diperiksa sebelum dijalankan.
      </p>
    </div>
  );
}

async function OwnerMenu({ compact = false }: { compact?: boolean }) {
  const owner = await getOwner();
  if (!owner) return null;
  return (
    <form action={logout} className={compact ? "" : "border-t border-krem/10 pt-4"}>
      {!compact && <p className="truncate px-1 text-xs text-krem/60" title={owner.email}>{owner.email}</p>}
      <button className={`flex items-center gap-2 rounded-lg text-sm text-krem/80 transition hover:bg-krem/10 hover:text-krem ${
        compact ? "border border-krem/20 px-3 py-1" : "mt-2 w-full px-1 py-1.5"}`}>
        <LogoutIcon />
        Keluar
      </button>
    </form>
  );
}
