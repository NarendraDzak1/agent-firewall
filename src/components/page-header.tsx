/** Judul halaman Pusat Penjual: label kecil, judul serif, keterangan, dan tombol opsional. */
export function PageHeader({
  eyebrow,
  title,
  children,
  action,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-lempung">{eyebrow}</p>
        <h1 className="mt-1 font-serif text-4xl font-medium tracking-tight text-hutan">{title}</h1>
        {children && <div className="mt-2 text-sm leading-relaxed text-tanah-muda">{children}</div>}
      </div>
      {action}
    </div>
  );
}
