import { Suspense } from "react";
import { AgentConsole } from "@/components/agent-console";
import { ApprovalCard } from "@/components/approval-card";
import { AutoRefresh } from "@/components/auto-refresh";
import { DecisionBadge, RiskMeter, VerdictBadge } from "@/components/badges";
import { ResetButton } from "@/components/reset-button";
import { PageHeader } from "@/components/page-header";
import { DashboardSkeleton } from "@/components/skeleton";
import { BlockIcon, CheckCircleIcon, ClockIcon, PauseIcon, ShieldIcon } from "@/components/toko/icons";
import { requireOwner } from "@/lib/auth/session";
import { getStats, listPendingApprovals, listRecentToolCalls, type ToolCallView } from "@/lib/dashboard/queries";
import { expireStaleApprovals } from "@/lib/firewall/approvals";
import { EXEC_LABEL, TOOL_LABEL, TRIGGER_LABEL, formatTime } from "@/lib/labels";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Pusat Penjual · Agent Firewall" title="Ringkasan" action={<ResetButton />}>
        Setiap aksi agen AI di tokomu dicegat, dinilai, dan dicatat sebelum dijalankan. Aksi berisiko menunggu keputusanmu.
      </PageHeader>
      <Suspense fallback={<DashboardSkeleton />}>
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
  const total = stats.allowed + stats.escalated + stats.blocked;

  return (
    <>
      <AutoRefresh active={investigating} />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Diizinkan" value={stats.allowed} total={total} Icon={CheckCircleIcon} tone="aman"
          note="Aksi aman, langsung jalan" />
        <Stat label="Ditahan" value={stats.escalated} total={total} Icon={PauseIcon} tone="tahan"
          note="Butuh persetujuanmu" />
        <Stat label="Diblokir" value={stats.blocked} total={total} Icon={BlockIcon} tone="blokir"
          note="Ditolak otomatis" />
        <Stat label="Menunggu keputusan" value={stats.pending} Icon={ClockIcon} tone={stats.pending > 0 ? "tahan" : "netral"}
          note={stats.pending > 0 ? "Tinjau di bawah" : "Semua sudah diputuskan"} />
      </section>

      {/*
        Urutan di HTML = urutan di layar sempit: persetujuan → panel agen → aktivitas.
        Di layar lebar (xl) panel agen pindah ke kolom kanan, sejajar dari atas.
      */}
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0 space-y-4 xl:col-start-1">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-hutan">
            Menunggu persetujuan
            <span className={`rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold ${
              pending.length > 0 ? "bg-tahan-muda text-tahan" : "bg-garis/60 text-tanah-muda"}`}>
              {pending.length}
            </span>
          </h2>
          {pending.length === 0 && (
            <div className="flex items-center gap-4 rounded-2xl border border-dashed border-garis bg-kertas/60 px-5 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-aman-muda text-aman">
                <ShieldIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-medium text-tanah">Tidak ada aksi yang menunggu.</p>
                <p className="text-sm text-tanah-muda">Aksi berisiko yang ditahan firewall akan muncul di sini untuk kamu putuskan.</p>
              </div>
            </div>
          )}
          {pending.map((item) => <ApprovalCard key={item.id} item={item} />)}
        </section>

        <aside className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <AgentConsole />
        </aside>

        <section className="min-w-0 xl:col-start-1">
          <h2 className="font-serif text-2xl text-hutan">Aktivitas terbaru</h2>
          <p className="text-sm text-tanah-muda">Setiap pemanggilan tool oleh agen beserta keputusan gateway.</p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-garis bg-kertas">
            {recent.length === 0 && <p className="px-4 py-8 text-center text-sm text-tanah-muda">Belum ada aktivitas.</p>}
            <ul className="divide-y divide-garis/70">
              {recent.map((t) => <ActivityRow key={t.id} t={t} />)}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

function ActivityRow({ t }: { t: ToolCallView }) {
  const reason = t.decision === "allow" ? "Sesuai kebijakan" : t.reasons.join(" ");
  const long = reason.length > 140;
  return (
    <li className="grid gap-x-4 gap-y-2 px-5 py-4 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <div className="text-xs text-tanah-muda">
        <p className="whitespace-nowrap font-mono">{formatTime(t.createdAt)}</p>
        <p className="mt-0.5">{t.session ? TRIGGER_LABEL[t.session.trigger] : "-"}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-tanah">{TOOL_LABEL[t.toolName] ?? t.toolName}</span>
          <DecisionBadge decision={t.decision} />
          {t.investigation?.verdict && <VerdictBadge verdict={t.investigation.verdict} />}
          <RiskMeter score={t.riskScore} />
          <span className="text-xs text-tanah-muda">
            {EXEC_LABEL[t.executionStatus]}
            {t.approval && t.approval.status !== "menunggu" && <> · {t.approval.status} oleh {t.approval.decidedBy}</>}
          </span>
        </div>
        {long ? (
          <details className="group mt-1.5 text-xs text-tanah-muda">
            <summary className="cursor-pointer list-none">
              <span className="line-clamp-2 group-open:line-clamp-none">{reason}</span>
              <span className="font-medium text-hutan underline underline-offset-2 group-open:hidden">Selengkapnya</span>
            </summary>
          </details>
        ) : (
          <p className="mt-1.5 text-xs text-tanah-muda">{reason}</p>
        )}
      </div>
    </li>
  );
}

/** Muat ulang otomatis selama investigasi berjalan, atau baru saja dijadwalkan (< 2 menit). */
function needsAutoRefresh(pending: ToolCallView[]): boolean {
  const now = Date.now();
  return pending.some(
    (t) => t.investigation?.status === "berjalan" || (!t.investigation && now - new Date(t.createdAt).getTime() < 120_000),
  );
}

const TONE = {
  aman: { icon: "bg-aman-muda text-aman", value: "text-aman" },
  tahan: { icon: "bg-tahan-muda text-tahan", value: "text-tahan" },
  blokir: { icon: "bg-blokir-muda text-blokir", value: "text-blokir" },
  netral: { icon: "bg-garis/60 text-tanah-muda", value: "text-hutan" },
} as const;

function Stat({ label, value, total, Icon, tone, note }: {
  label: string;
  value: number;
  total?: number;
  Icon: (p: { className?: string }) => React.ReactElement;
  tone: keyof typeof TONE;
  note: string;
}) {
  const share = total ? Math.round((value / total) * 100) : null;
  return (
    <div className="rounded-2xl border border-garis bg-kertas p-5">
      <div className="flex min-h-10 items-start justify-between gap-2">
        <p className="text-sm font-medium leading-5 text-tanah">{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TONE[tone].icon}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className={`mt-2 font-serif text-4xl font-medium tabular-nums ${TONE[tone].value}`}>
        {value}
        {share !== null && <span className="ml-2 font-sans text-sm font-normal text-tanah-muda">{share}%</span>}
      </p>
      <p className="mt-1 text-xs text-tanah-muda">{note}</p>
    </div>
  );
}
