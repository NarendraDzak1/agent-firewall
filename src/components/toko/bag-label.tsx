"use client";

import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/toko/products";

/*
 * Label "Lereng" yang ditempel di foto kantong-kraft.jpg (1200 × 800).
 *
 * Muka depan kantong difoto dari kiri-atas, jadi bentuknya bukan persegi panjang:
 * garis bawah kantong lebih miring daripada garis atas, dan tepi kanan condong ke dalam.
 * Karena itu label tidak cukup diputar/dimiringkan biasa — label dipetakan dengan
 * transformasi perspektif (homografi) dari 4 sudut label ke 4 titik yang diukur
 * langsung pada foto, mengikuti garis-garis kantong.
 */
const PHOTO_W = 1200;
const PHOTO_H = 800;
const LABEL_W = 200;
const LABEL_H = 170;

/** Sudut label pada foto (piksel foto): kiri-atas, kanan-atas, kanan-bawah, kiri-bawah. */
const CORNERS: [number, number][] = [
  [418, 288],
  [596, 326],
  [579, 495],
  [413, 450],
];

/** Homografi yang memetakan persegi LABEL_W × LABEL_H ke 4 titik CORNERS, sebagai CSS matrix3d. */
function perspectiveMatrix(): string {
  const src: [number, number][] = [
    [0, 0],
    [LABEL_W, 0],
    [LABEL_W, LABEL_H],
    [0, LABEL_H],
  ];
  // Sistem 8 persamaan: x' = (a·x + b·y + c) / (g·x + h·y + 1), y' = (d·x + e·y + f) / (g·x + h·y + 1)
  const A: number[][] = [];
  const B: number[] = [];
  src.forEach(([x, y], i) => {
    const [u, v] = CORNERS[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  });
  // Eliminasi Gauss
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [B[col], B[pivot]] = [B[pivot], B[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let k = col; k < n; k++) A[r][k] -= f * A[col][k];
      B[r] -= f * B[col];
    }
  }
  const [a, b, c, d, e, f, g, h] = B.map((val, i) => val / A[i][i]);
  // CSS matrix3d ditulis per kolom
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].map((x) => +x.toFixed(8)).join(",")})`;
}

const MATRIX = perspectiveMatrix();

export function BagLabel({ product }: { product: Product }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  // Label disusun dalam piksel foto asli (1200 × 800), lalu diskalakan ke ukuran foto di layar.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PHOTO_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const long = product.short.length > 8;
  const gid = `bayang-${product.slug}`;

  return (
    <div ref={box} className="pointer-events-none absolute inset-0 mix-blend-multiply" aria-hidden>
      <div
        className="absolute left-0 top-0 origin-top-left transition-opacity duration-300"
        style={{ width: PHOTO_W, height: PHOTO_H, transform: `scale(${scale})`, opacity: scale ? 1 : 0 }}
      >
        <svg
          width={LABEL_W}
          height={LABEL_H}
          viewBox={`0 0 ${LABEL_W} ${LABEL_H}`}
          className="absolute left-0 top-0 origin-top-left text-tanah"
          style={{ transform: MATRIX }}
        >
          <defs>
            {/* kantong melengkung ke belakang di sisi kanan: label sedikit menggelap */}
            <linearGradient id={gid} x1="0" x2="1">
              <stop offset="0.55" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <rect width={LABEL_W} height={LABEL_H} fill="#fbf6ec" />
          <rect width={LABEL_W} height="18" fill={product.color} />
          <rect y={LABEL_H - 6} width={LABEL_W} height="6" fill={product.color} />
          <text x="100" y="40" textAnchor="middle" fontSize="9" letterSpacing="3.5" fontWeight="600" fill="currentColor" className="font-mono">
            LERENG
          </text>
          <line x1="72" x2="128" y1="50" y2="50" stroke="currentColor" strokeOpacity="0.3" />
          <text x="100" y={long ? 84 : 88} textAnchor="middle" fontSize={long ? 23 : 31} fontStyle="italic" fill="currentColor" className="font-serif">
            {product.short}
          </text>
          {product.facts.map((f, i) => (
            <text key={f} x="100" y={114 + i * 13} textAnchor="middle" fontSize="8" letterSpacing="0.6" fill="#6b5442" className="font-mono">
              {f.toUpperCase()}
            </text>
          ))}
          <rect width={LABEL_W} height={LABEL_H} fill={`url(#${gid})`} />
        </svg>
      </div>
    </div>
  );
}
