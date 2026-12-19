/**
 * Hitungan penjualan untuk tool ringkasan_penjualan.
 * File ini tanpa import (murni), supaya bisa diuji langsung oleh unit test.
 */
export const ORDER_STATUSES = ["semua", "dibayar", "dikirim", "selesai", "dibatalkan", "direfund"] as const;
export const PERIODS = ["hari_ini", "7_hari", "30_hari", "semua"] as const;
export type Period = (typeof PERIODS)[number];

const WIB_OFFSET_MS = 7 * 3_600_000;

/** Awal periode dalam ISO (UTC). "hari_ini" = sejak pukul 00.00 WIB. */
export function periodStart(periode: Period, now = new Date()): string | null {
  if (periode === "semua") return null;
  if (periode === "hari_ini") {
    const wib = new Date(now.getTime() + WIB_OFFSET_MS);
    wib.setUTCHours(0, 0, 0, 0);
    return new Date(wib.getTime() - WIB_OFFSET_MS).toISOString();
  }
  const days = periode === "7_hari" ? 7 : 30;
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export interface SummaryOrder {
  status: string;
  total: number;
  payment_method: string | null;
  order_items: { product_name: string; quantity: number }[] | null;
}

/** Bagian hitungan murni (tanpa database), supaya bisa diuji unit test. */
export function summarizeOrders(orders: SummaryOrder[]) {
  const perStatus: Record<string, number> = {};
  let nilaiPesananAktif = 0;
  let sudahDibayar = 0;
  const terjual = new Map<string, number>();

  for (const o of orders) {
    perStatus[o.status] = (perStatus[o.status] ?? 0) + 1;
    const aktif = o.status === "dibayar" || o.status === "dikirim" || o.status === "selesai";
    if (!aktif) continue;
    nilaiPesananAktif += o.total;
    // COD baru dibayar saat barang diterima (status selesai).
    if (o.payment_method !== "cod" || o.status === "selesai") sudahDibayar += o.total;
    for (const i of o.order_items ?? []) terjual.set(i.product_name, (terjual.get(i.product_name) ?? 0) + i.quantity);
  }

  return {
    jumlah_pesanan: orders.length,
    per_status: perStatus,
    nilai_pesanan_aktif: nilaiPesananAktif,
    sudah_dibayar: sudahDibayar,
    rata_rata_per_pesanan_aktif: Math.round(nilaiPesananAktif / Math.max(1, orders.length - (perStatus.dibatalkan ?? 0) - (perStatus.direfund ?? 0))),
    produk_terlaris: [...terjual.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([produk, jumlah]) => ({ produk, jumlah })),
  };
}

