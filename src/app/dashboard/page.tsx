import { Suspense } from "react";
import { AgentConsole } from "@/components/agent-console";
import { ApprovalCard } from "@/components/approval-card";
import { AutoRefresh } from "@/components/auto-refresh";
import { DecisionBadge, RiskMeter, VerdictBadge } from "@/components/badges";
import { ResetButton } from "@/components/reset-button";
import { requireOwner } from "@/lib/auth/session";
import { getStats, listPendingApprovals, listRecentToolCalls, type ToolCallView } from "@/lib/dashboard/queries";
import { expireStaleApprovals } from "@/lib/firewall/approvals";
import { EXEC_LABEL, TOOL_LABEL, TRIGGER_LABEL, formatTime } from "@/lib/labels";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Ringkasan</h1>
          <p className="text-sm text-slate-500">Setiap aksi agen AI dicegat, dinilai, dan dicatat sebelum dijalankan.</p>
        </div>
        <ResetButton />
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400">Memuat data…</p>}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  await requireOwner();
  await expireStaleApprovals();
  const [stats, pending, recent] = await Promise.all([getStats(), listPendingApprovals(), listRecentToolCalls()]);
  const investigating = needsAutoRefresh(pending);

  return (
    <>
      <AutoRefresh active={investigating} />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Diizinkan" value={stats.allowed} tone="text-emerald-700" />
        <Stat label="Ditahan" value={stats.escalated} tone="text-amber-700" />
        <Stat label="Diblokir" value={stats.blocked} tone="text-red-700" />
        <Stat label="Menunggu keputusan" value={stats.pending} tone="text-slate-900" />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <section className="space-y-4">
          <h2 className="text-lg font-bold">Menunggu persetujuan ({pending.length})</h2>
          {pending.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Tidak ada aksi yang menunggu. Coba jalankan agen di panel samping.
            </p>
          )}
          {pending.map((item) => <ApprovalCard key={item.id} item={item} />)}
        </section>
        <AgentConsole />
      </div>

      <section>
        <h2 className="text-lg font-bold">Aktivitas terbaru</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Waktu</th>
                <th className="px-4 py-2">Sumber</th>
                <th className="px-4 py-2">Tool</th>
                <th className="px-4 py-2">Keputusan</th>
                <th className="px-4 py-2">Risiko</th>
                <th className="px-4 py-2">Eksekusi</th>
                <th className="px-4 py-2">Alasan / investigasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">Belum ada aktivitas.</td></tr>
              )}
              {recent.map((t) => (
                <tr key={t.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{formatTime(t.createdAt)}</td>
                  <td className="px-4 py-2 text-xs">{t.session ? TRIGGER_LABEL[t.session.trigger] : "-"}</td>
                  <td className="px-4 py-2 font-medium">{TOOL_LABEL[t.toolName] ?? t.toolName}</td>
                  <td className="px-4 py-2"><DecisionBadge decision={t.decision} /></td>
                  <td className="px-4 py-2"><RiskMeter score={t.riskScore} /></td>
                  <td className="px-4 py-2 text-xs">
                    {EXEC_LABEL[t.executionStatus]}
                    {t.approval && t.approval.status !== "menunggu" && (
                      <span className="block text-slate-400">{t.approval.status} · {t.approval.decidedBy}</span>
                    )}
                  </td>
                  <td className="max-w-md px-4 py-2 text-xs text-slate-600">
                    {t.investigation?.verdict && <span className="mr-1"><VerdictBadge verdict={t.investigation.verdict} /></span>}
                    {t.decision === "allow" ? "Sesuai kebijakan" : t.reasons.join(" ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/** Muat ulang otomatis selama investigasi berjalan, atau baru saja dijadwalkan (< 2 menit). */
function needsAutoRefresh(pending: ToolCallView[]): boolean {
  const now = Date.now();
  return pending.some(
    (t) => t.investigation?.status === "berjalan" || (!t.investigation && now - new Date(t.createdAt).getTime() < 120_000),
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}
