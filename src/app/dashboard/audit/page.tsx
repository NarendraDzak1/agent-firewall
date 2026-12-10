import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/session";
import { listAuditLog } from "@/lib/dashboard/queries";
import { EVENT_LABEL, formatTime } from "@/lib/labels";

export default function AuditPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audit log</h1>
        <p className="mt-1 text-sm text-slate-500">
          Catatan append-only: database menolak setiap upaya mengubah atau menghapus baris yang sudah tertulis.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400">Memuat audit log…</p>}>
        <AuditTable />
      </Suspense>
    </div>
  );
}

async function AuditTable() {
  await requireOwner();
  const rows = await listAuditLog();
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-2">#</th>
            <th className="px-4 py-2">Waktu</th>
            <th className="px-4 py-2">Peristiwa</th>
            <th className="px-4 py-2">Detail</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Belum ada catatan.</td></tr>}
          {rows.map((r) => (
            <tr key={r.id} className="align-top">
              <td className="px-4 py-2 font-mono text-xs text-slate-400">{r.id}</td>
              <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{formatTime(r.createdAt)}</td>
              <td className="px-4 py-2 font-medium">{EVENT_LABEL[r.event] ?? r.event}</td>
              <td className="px-4 py-2">
                {Object.keys(r.detail).length > 0 && (
                  <pre className="max-h-40 max-w-2xl overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-600">
                    {JSON.stringify(r.detail, null, 1)}
                  </pre>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
