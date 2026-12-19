"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BoxIcon, ExternalIcon, GridIcon, LogIcon, SlidersIcon } from "@/components/toko/icons";

const LINKS = [
  { href: "/dashboard", label: "Ringkasan", Icon: GridIcon },
  { href: "/dashboard/pesanan", label: "Pesanan", Icon: BoxIcon },
  { href: "/dashboard/kebijakan", label: "Kebijakan", Icon: SlidersIcon },
  { href: "/dashboard/audit", label: "Audit log", Icon: LogIcon },
] as const;

/**
 * Menu Pusat Penjual; menandai halaman yang sedang dibuka.
 * "vertical" untuk sidebar (layar lebar), "horizontal" untuk bar atas (HP).
 */
export function DashboardNav({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const vertical = orientation === "vertical";

  return (
    <nav className={vertical ? "space-y-1" : "-mx-1 flex gap-1 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] [scrollbar-width:none]"}>
      {LINKS.map(({ href, label, Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 whitespace-nowrap rounded-xl text-sm transition ${
              vertical ? "px-3 py-2.5" : "px-3 py-1.5"} ${
              active ? "bg-krem/15 font-medium text-krem" : "text-krem/70 hover:bg-krem/10 hover:text-krem"}`}>
            <Icon className={vertical ? "h-5 w-5" : "hidden"} />
            {label}
            {active && vertical && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lempung" aria-hidden />}
          </Link>
        );
      })}
      <Link href="/" className={`flex items-center gap-3 whitespace-nowrap rounded-xl text-sm text-krem/70 transition hover:bg-krem/10 hover:text-krem ${
        vertical ? "mt-4 border-t border-krem/10 px-3 pb-2.5 pt-4" : "px-3 py-1.5"}`}>
        <ExternalIcon className={vertical ? "h-5 w-5" : "h-3.5 w-3.5"} />
        Lihat toko
      </Link>
    </nav>
  );
}
