/**
 * Penyensoran data pribadi di halaman "Pesanan saya" / "Lacak pesanan".
 *
 * Halaman lacak bisa dibuka siapa pun yang tahu nomor pesanan + email, jadi
 * yang ditampilkan hanya secukupnya untuk mengenali pesanan sendiri:
 * nama depan + inisial, dan kota/bagian akhir alamat. Data lengkap hanya
 * terlihat oleh pemilik toko di dashboard. Penyensoran dilakukan di SERVER,
 * sehingga data lengkap tidak pernah terkirim ke browser.
 *
 * File ini tanpa import agar bisa diuji langsung oleh unit test.
 */

/** "Budi Contoh Santoso" → "Budi C. S." */
export function maskName(name: string | null): string | null {
  if (!name) return name;
  const [first, ...rest] = name.trim().split(/\s+/);
  return [first, ...rest.map((w) => `${w[0].toUpperCase()}.`)].join(" ");
}

/** "Jl. Melati No. 5, Cibitung, Bekasi 17520" → "Jl***, Cibitung, Bekasi 17520" (2 bagian terakhir tetap). */
export function maskAddress(address: string | null): string | null {
  if (!address) return address;
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  const keep = parts.length > 2 ? parts.slice(-2) : parts.length === 2 ? parts.slice(-1) : [];
  const hidden = parts.slice(0, parts.length - keep.length).join(", ");
  return [`${hidden.slice(0, 3)}***`, ...keep].join(", ");
}
