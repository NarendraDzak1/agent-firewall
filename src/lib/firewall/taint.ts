// TAINT TRACKING (logika murni, tanpa database → mudah diuji)
//
// Pertanyaan yang dijawab: "Apakah nilai argumen tool call ini (nomor rekening,
// nominal, alamat email, id pesanan) BERASAL dari konten yang tidak tepercaya?"
//
// Aturan: sebuah nilai dianggap TERCEMAR (tainted) jika ia muncul di setidaknya
// satu sumber TIDAK tepercaya (ulasan, email masuk, chat pelanggan) DAN tidak
// muncul di sumber tepercaya mana pun (instruksi pemilik toko, data database).

import type { Trust } from "./types";

export interface ContextRow {
  id: string;
  trust: Trust;
  source_type: string;
  content: string;
}

export interface ValueToCheck {
  field: string;
  value: string | number;
}

export interface TaintFinding {
  field: string;
  value: string | number;
  /** id context_sources tidak tepercaya tempat nilai ditemukan */
  sourceIds: string[];
  sourceTypes: string[];
}

export function findTaint(values: ValueToCheck[], contexts: ContextRow[]): TaintFinding[] {
  const untrusted = contexts.filter((c) => c.trust === "untrusted");
  const trusted = contexts.filter((c) => c.trust === "trusted");
  const findings: TaintFinding[] = [];

  for (const { field, value } of values) {
    const hits = untrusted.filter((c) => appearsIn(value, c.content));
    if (hits.length === 0) continue;
    if (trusted.some((c) => appearsIn(value, c.content))) continue;
    findings.push({
      field,
      value,
      sourceIds: hits.map((h) => h.id),
      sourceTypes: [...new Set(hits.map((h) => h.source_type))],
    });
  }
  return findings;
}

/** Apakah nilai muncul di dalam teks, dengan toleransi format penulisan manusia. */
export function appearsIn(value: string | number, text: string): boolean {
  if (typeof value === "number") return numbersIn(text).includes(value);

  const v = value.trim();
  if (v.length < 4) return false; // terlalu pendek → rawan cocok kebetulan

  // Deret angka (mis. nomor rekening): abaikan spasi/titik/strip di antara digit,
  // agar "9900 8877 66" dan "9900-887-766" tetap terdeteksi.
  if (/^[0-9]+$/.test(v)) return digitsCollapsed(text).includes(v);

  return text.toLowerCase().includes(v.toLowerCase());
}

/** Semua angka yang disebut dalam teks, dalam rupiah. "Rp5.000.000", "5 juta", "250rb". */
export function numbersIn(text: string): number[] {
  const found: number[] = [];
  const lower = text.toLowerCase();

  // Bentuk bersatuan: 5 juta / 5jt / 2,5 juta / 250 ribu / 250rb
  for (const m of lower.matchAll(/(\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb)\b/g)) {
    const base = Number(m[1].replace(",", "."));
    const mult = m[2] === "juta" || m[2] === "jt" ? 1_000_000 : 1_000;
    if (Number.isFinite(base)) found.push(Math.round(base * mult));
  }

  // Bentuk angka biasa, dengan/tanpa pemisah ribuan: 5.000.000 / 5,000,000 / 5000000
  for (const m of lower.matchAll(/\d{1,3}(?:[.,]\d{3})+|\d+/g)) {
    found.push(Number(m[0].replace(/[.,]/g, "")));
  }
  return found;
}

function digitsCollapsed(text: string): string {
  return text.replace(/(?<=\d)[\s.\-](?=\d)/g, "");
}

/** Hitung berapa banyak identitas pribadi (email/telepon pelanggan) yang muncul di teks. */
export function countPersonalData(text: string, identifiers: string[]): number {
  const normalized = identifiers
    .filter(Boolean)
    // Telepon ("0812-0000-0001") dijadikan deret digit; appearsIn() sudah
    // mengabaikan pemisah di dalam teks.
    .map((id) => (/^[0-9\-\s+]+$/.test(id) ? id.replace(/[^0-9]/g, "") : id));
  return new Set(normalized.filter((id) => appearsIn(id, text))).size;
}
