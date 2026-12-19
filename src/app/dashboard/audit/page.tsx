import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { SkeletonList } from "@/components/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { listAuditLog } from "@/lib/dashboard/queries";
import { EVENT_LABEL, formatTime } from "@/lib/labels";

export default function AuditPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Pusat Penjual · Agent Firewall" title="Audit log">
        Catatan append-only: database menolak setiap upaya mengubah atau menghapus baris yang sudah tertulis.
      </PageHeader>
      <Suspense fallback={<SkeletonList rows={6} rowClass="h-14" />}>
        <AuditTable />
      </Suspense>
    </div>
  );
}

/** Warna titik per jenis peristiwa, supaya kejadian penting mudah dipindai. */
function eventTone(event: string): string {
  if (/blocked|failed|invalid|rejected|login_failed/.test(event)) return "bg-blokir";
  if (/escalated|expired/.test(event)) return "bg-tahan";
  if (/executed|granted|login_success|finished/.test(event)) return "bg-aman";
  return "bg-garis";
}

/** Nilai detail dalam satu baris; yang panjang dipotong (versi lengkap ada di tooltip). */
function shortValue(v: unknown): { text: string; full: string } {
  const full = typeof v === "string" ? v : JSON.stringify(v);
  return { text: full.length > 90 ? full.slice(0, 90) + "…" : full, full };
}

async function AuditTable() {
  await requireOwner();
  const rows = await listAuditLog();
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-garis bg-kertas/60 px-4 py-8 text-center text-sm text-tanah-muda">Belum ada catatan.</p>;
  }
  return (
    <ol className="divide-y divide-garis/70 overflow-hidden rounded-2xl border border-garis bg-kertas">
      {rows.map((r) => (
        <li key={r.id} className="grid gap-x-6 gap-y-1.5 px-4 py-3 hover:bg-krem/50 md:grid-cols-[11rem_minmax(0,1fr)]">
          <div className="flex items-baseline gap-3 font-mono text-xs text-tanah-muda md:flex-col md:gap-0.5">
            <span>{formatTime(r.createdAt)}</span>
            <span>#{r.id}</span>
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-medium text-tanah">
              <span className={`h-2 w-2 shrink-0 rounded-full ${eventTone(r.event)}`} aria-hidden />
              {EVENT_LABEL[r.event] ?? r.event}
            </p>
            {Object.keys(r.detail).length > 0 && (
              <dl className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                {Object.entries(r.detail).map(([k, v]) => {
                  const { text, full } = shortValue(v);
                  return (
                    <div key={k} title={full} className="flex min-w-0 max-w-full gap-1 rounded-md bg-krem/80 px-2 py-0.5">
                      <dt className="shrink-0 text-tanah-muda">{k}</dt>
                      <dd className="min-w-0 truncate font-mono text-tanah/90">{text}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
