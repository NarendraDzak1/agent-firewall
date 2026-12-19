/**
 * Katalog produk toko demo (data sintetis) + perhitungan harga.
 * File ini sengaja tanpa import, supaya bisa dipakai di server, browser,
 * dan unit test sekaligus. Harga final SELALU dihitung ulang di server.
 */

export interface Product {
  slug: string;
  /** Nama tetap seperti di database (ulasan & rincian pesanan merujuk nama ini). */
  name: string;
  /** Nama pendek untuk label kemasan. */
  short: string;
  price: number;
  category: Category;
  note: string;
  description: string;
  /** Baris kecil di label kemasan, mis. asal & ketinggian kebun. */
  facts: string[];
  /** Bentuk kemasan: kantong kopi memakai foto kantong kraft + label Lereng. */
  pack: "kantong" | "toples" | "alat";
  /** Warna aksen label (hex). */
  color: string;
  /** Foto produk di /public/foto (selain kantong kopi). Lihat public/foto/KREDIT.md. */
  photo?: string;
}

export const CATEGORIES = ["Kopi Arabika", "Kopi Robusta", "Teh & Pelengkap", "Alat Seduh", "Perlengkapan"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRODUCTS: readonly Product[] = [
  {
    slug: "kopi-gayo-arabika", name: "Kopi Gayo Arabika 250g", short: "Gayo", price: 95000, category: "Kopi Arabika",
    pack: "kantong", color: "#1f3a2d", facts: ["Aceh Tengah", "1.400 mdpl", "Sangrai medium"],
    note: "Cokelat hitam, gula aren, sedikit jeruk.",
    description: "Biji arabika dari kebun petani di lereng Gayo, Aceh Tengah. Diproses semi-washed (giling basah), lalu kami sangrai medium setiap minggu. Body tebal, manisnya panjang. Cocok untuk V60, French press, maupun espresso.",
  },
  {
    slug: "kopi-toraja-sapan", name: "Kopi Toraja Sapan 250g", short: "Toraja", price: 115000, category: "Kopi Arabika",
    pack: "kantong", color: "#5a2e22", facts: ["Sulawesi Selatan", "1.700 mdpl", "Sangrai medium-dark"],
    note: "Rempah, dark chocolate, body tebal.",
    description: "Dari desa Sapan di lereng Gunung Sesean, Toraja Utara. Diproses semi-washed, lalu disangrai medium-dark. Aftertaste rempah yang panjang, nikmat diseduh tubruk maupun dibuat kopi susu.",
  },
  {
    slug: "kopi-kintamani", name: "Kopi Kintamani Bali 250g", short: "Kintamani", price: 105000, category: "Kopi Arabika",
    pack: "kantong", color: "#c58b3c", facts: ["Bangli, Bali", "1.300 mdpl", "Proses natural"],
    note: "Jeruk, gula tebu, keasaman cerah.",
    description: "Ditanam berdampingan dengan pohon jeruk oleh petani subak abian di dataran tinggi Kintamani. Proses natural memberi rasa buah yang manis dan cerah. Paling enak diseduh V60.",
  },
  {
    slug: "kopi-flores-bajawa", name: "Kopi Flores Bajawa 250g", short: "Bajawa", price: 100000, category: "Kopi Arabika",
    pack: "kantong", color: "#6f7d3a", facts: ["Ngada, NTT", "1.400 mdpl", "Proses washed"],
    note: "Kacang panggang, karamel, lembut.",
    description: "Tumbuh di tanah vulkanik di kaki Gunung Inerie, Flores. Proses washed membuat rasanya bersih dan seimbang. Pilihan aman untuk yang baru mulai ngopi tanpa gula.",
  },
  {
    slug: "kopi-java-ijen", name: "Kopi Java Ijen Raung 250g", short: "Ijen", price: 98000, category: "Kopi Arabika",
    pack: "kantong", color: "#2f4b5c", facts: ["Bondowoso, Jatim", "1.500 mdpl", "Proses honey"],
    note: "Madu, apel merah, manis bersih.",
    description: "Dari perkebunan di antara Gunung Ijen dan Raung. Proses honey menyisakan sebagian lendir buah saat dijemur, sehingga manisnya seperti madu. Cocok untuk V60 dan Aeropress.",
  },
  {
    slug: "kopi-mandailing", name: "Kopi Mandailing 250g", short: "Mandailing", price: 92000, category: "Kopi Arabika",
    pack: "kantong", color: "#3b3127", facts: ["Sumatera Utara", "1.300 mdpl", "Sangrai dark"],
    note: "Earthy, cokelat pahit, rendah asam.",
    description: "Kopi legendaris dari Tapanuli Selatan, diproses giling basah dan disangrai dark. Rendah asam dan pekat, cocok untuk espresso dan kopi susu.",
  },
  {
    slug: "kopi-wamena", name: "Kopi Wamena Papua 250g", short: "Wamena", price: 130000, category: "Kopi Arabika",
    pack: "kantong", color: "#8a3b2e", facts: ["Lembah Baliem", "1.600 mdpl", "Organik"],
    note: "Floral, cokelat susu, ringan.",
    description: "Ditanam secara organik oleh petani di Lembah Baliem, Papua, tanpa pupuk kimia. Produksinya sedikit, rasanya lembut dengan aroma bunga.",
  },
  {
    slug: "robusta-temanggung", name: "Robusta Temanggung 250g", short: "Temanggung", price: 65000, category: "Kopi Robusta",
    pack: "kantong", color: "#4a3b2b", facts: ["Jawa Tengah", "900 mdpl", "Petik merah"],
    note: "Pahit tegas, aroma tembakau, kafein tinggi.",
    description: "Robusta petik merah dari lereng Gunung Sindoro-Sumbing. Body tebal dan kafein tinggi — teman begadang dan bahan es kopi susu yang mantap.",
  },
  {
    slug: "robusta-lampung", name: "Robusta Lampung 250g", short: "Lampung", price: 60000, category: "Kopi Robusta",
    pack: "kantong", color: "#6b4f2c", facts: ["Lampung Barat", "800 mdpl", "Sangrai medium-dark"],
    note: "Cokelat, kacang, pahit yang bersih.",
    description: "Dari sentra robusta terbesar di Indonesia. Disangrai medium-dark untuk kopi tubruk harian yang kental dan bersahabat di kantong.",
  },
  {
    slug: "paket-sampler-nusantara", name: "Paket Sampler Nusantara (4 × 100g)", short: "Sampler", price: 159000, category: "Kopi Arabika",
    pack: "kantong", color: "#9a6b3f", facts: ["Gayo · Toraja", "Kintamani · Ijen", "4 × 100 g"],
    note: "Empat lereng dalam satu kotak, buat yang ingin mencoba.",
    description: "Empat kopi arabika favorit kami dalam kemasan 100 g: Gayo, Toraja, Kintamani, dan Ijen. Cara paling mudah menemukan karakter kopi yang paling cocok untukmu.",
  },
  {
    slug: "teh-melati-premium", photo: "/foto/teh.jpg", name: "Teh Melati Premium 100g", short: "Melati", price: 45000, category: "Teh & Pelengkap",
    pack: "toples", color: "#8c9a5e", facts: ["Jawa Tengah", "Teh hijau", "Seduh 3 menit"],
    note: "Wangi melati segar, rasa bersih.",
    description: "Daun teh hijau dari perkebunan di lereng Gunung Lawu, diharumkan bunga melati segar berulang kali. Seduh dengan air 80°C selama 3 menit.",
  },
  {
    slug: "gula-aren-cair", photo: "/foto/gula-aren.jpg", name: "Gula Aren Cair 500ml", short: "Gula Aren", price: 38000, category: "Teh & Pelengkap",
    pack: "toples", color: "#7a4a2a", facts: ["Banten", "Tanpa pengawet", "500 ml"],
    note: "Karamel, sedikit asap, tidak terlalu manis.",
    description: "Nira aren yang dimasak perlahan oleh perajin di Banten, tanpa pengawet. Pemanis wajib untuk es kopi susu di rumah.",
  },
  {
    slug: "french-press", photo: "/foto/french-press.jpg", name: "French Press 600ml", short: "French Press", price: 245000, category: "Alat Seduh",
    pack: "alat", color: "#3d4f5c", facts: ["600 ml", "Kaca borosilikat", "Saringan 4 lapis"],
    note: "Untuk 2–3 cangkir, cara seduh paling santai.",
    description: "Gelas kaca borosilikat tahan panas dengan saringan stainless steel 4 lapis. Masukkan kopi giling kasar, tuang air, tunggu 4 menit, tekan.",
  },
  {
    slug: "grinder-kopi-manual", photo: "/foto/grinder.jpg", name: "Grinder Kopi Manual", short: "Grinder", price: 750000, category: "Alat Seduh",
    pack: "alat", color: "#2e2219", facts: ["Burr stainless", "40 tingkat", "Ringkas"],
    note: "Dari espresso halus sampai cold brew kasar.",
    description: "Penggiling kopi manual dengan burr stainless steel dan 40 tingkat kehalusan. Giling sesaat sebelum diseduh supaya aromanya tidak hilang. Ringkas untuk dibawa naik gunung.",
  },
  {
    slug: "mesin-espresso-mini", photo: "/foto/espresso.jpg", name: "Mesin Espresso Mini", short: "Espresso", price: 1250000, category: "Alat Seduh",
    pack: "alat", color: "#b4602f", facts: ["15 bar", "Steam wand", "Tangki 1 L"],
    note: "Latte dan cappuccino ala kedai, di dapur sendiri.",
    description: "Mesin espresso rumahan bertekanan 15 bar dengan steam wand untuk membuat busa susu. Tangki air 1 liter, panas dalam 30 detik.",
  },
  {
    slug: "tumbler-stainless", photo: "/foto/tumbler.jpg", name: "Tumbler Stainless 500ml", short: "Tumbler", price: 149000, category: "Perlengkapan",
    pack: "alat", color: "#2f5443", facts: ["500 ml", "Dingin 12 jam", "Anti tumpah"],
    note: "Teman bawa kopi ke kantor atau ke kebun.",
    description: "Tumbler dinding ganda vakum. Minuman dingin tetap dingin hingga 12 jam, panas hingga 6 jam. Tutup anti tumpah.",
  },
  {
    slug: "filter-kertas-v60", photo: "/foto/v60.jpg", name: "Filter Kertas V60 (100 lembar)", short: "Filter V60", price: 30000, category: "Perlengkapan",
    pack: "kantong", color: "#a89a82", facts: ["Ukuran 02", "100 lembar", "1–4 cangkir"],
    note: "Tidak meninggalkan rasa kertas.",
    description: "Kertas saring kerucut ukuran 02 untuk dripper V60. Bilas dengan air panas sebelum dipakai agar rasa kopi lebih bersih.",
  },
];

export function productBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function rupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}

// ---------------------------------------------------------------------
// Pengiriman, pembayaran, dan total
// ---------------------------------------------------------------------
export const SHIPPING = {
  reguler: { label: "Reguler (3–5 hari)", cost: 15000 },
  ekspres: { label: "Ekspres (1–2 hari)", cost: 30000 },
} as const;
export type ShippingMethod = keyof typeof SHIPPING;

/** Gratis ongkir reguler untuk belanja minimal ini. */
export const FREE_SHIPPING_MIN = 300000;

export const PAYMENT = {
  transfer: "Transfer bank (simulasi)",
  ewallet: "E-wallet (simulasi)",
  cod: "Bayar di tempat (COD)",
} as const;
export type PaymentMethod = keyof typeof PAYMENT;

export const MAX_QTY = 20;

export interface CartLine {
  slug: string;
  qty: number;
}

export interface PricedLine {
  product: Product;
  qty: number;
  lineTotal: number;
}

export interface Totals {
  lines: PricedLine[];
  subtotal: number;
  shippingCost: number;
  total: number;
}

/**
 * Hitung total dari isi keranjang. Produk tak dikenal diabaikan, produk yang sama
 * digabung jadi satu baris, dan jumlah per produk dibatasi 1–MAX_QTY.
 */
export function priceCart(cart: readonly CartLine[], method: ShippingMethod = "reguler"): Totals {
  const qtyBySlug = new Map<string, number>();
  for (const { slug, qty } of cart) {
    const q = Math.floor(qty);
    if (!productBySlug(slug) || !Number.isFinite(q)) continue;
    qtyBySlug.set(slug, (qtyBySlug.get(slug) ?? 0) + Math.max(1, q));
  }
  const lines: PricedLine[] = [];
  for (const [slug, total] of qtyBySlug) {
    const product = productBySlug(slug)!;
    const q = Math.min(MAX_QTY, total);
    lines.push({ product, qty: q, lineTotal: product.price * q });
  }
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const shippingCost =
    lines.length === 0 ? 0 : method === "reguler" && subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING[method].cost;
  return { lines, subtotal, shippingCost, total: subtotal + shippingCost };
}

export const ORDER_STATUS_STEPS = ["dibayar", "dikirim", "selesai"] as const;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  dibayar: "Dibayar, sedang dikemas",
  dikirim: "Sedang dikirim",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  direfund: "Dana dikembalikan",
};

/**
 * Label status untuk pembeli & pemilik. Untuk COD, uang baru dibayar saat barang diterima,
 * jadi tahap pertama tidak boleh disebut "Dibayar". (Di database tahapnya tetap sama:
 * dibayar → dikirim → selesai; "dibayar" di sini berarti pesanan sudah diterima toko dan dikemas.)
 */
export function orderStatusLabel(status: string, paymentMethod?: string | null): string {
  if (paymentMethod === "cod") {
    if (status === "dibayar") return "Dikemas · bayar saat diterima";
    if (status === "dikirim") return "Sedang dikirim · siapkan pembayaran";
    if (status === "selesai") return "Selesai · dibayar saat diterima";
  }
  return ORDER_STATUS_LABEL[status] ?? status;
}
