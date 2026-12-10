"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { decide, type ActionState } from "@/app/dashboard/actions";
import { RiskMeter, VerdictBadge } from "@/components/badges";
import type { ToolCallView } from "@/lib/dashboard/queries";
import { TOOL_LABEL, TRIGGER_LABEL, formatTime } from "@/lib/labels";

const ARG_LABEL: Record<string, string> = {
  order_id: "Pesanan",
  amount: "Nominal",
  bank_name: "Bank",
  account_number: "No. rekening",
  reason: "Alasan",
  to_address: "Kepada",
  subject: "Subjek",
  body: "Isi",
};

function formatArg(key: string, value: unknown): string {
  if (key === "amount" && typeof value === "number") return "Rp" + value.toLocaleString("id-ID");
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function ApprovalCard({ item }: { item: ToolCallView }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(decide, {});
  const [retrying, setRetrying] = useState(false);
  const inv = item.investigation;

  async function reinvestigate() {
    setRetrying(true);
    await fetch(`/api/investigations/${item.id}`, { method: "POST" }).catch(() => null);
    setRetrying(false);
    router.refresh();
  }

  return (
    <article className="rounded-2xl border-2 border-amber-300 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Menunggu keputusan</p>
          <h3 className="text-lg font-bold">{TOOL_LABEL[item.toolName] ?? item.toolName}</h3>
          <p className="text-xs text-slate-500">
            {item.session ? TRIGGER_LABEL[item.session.trigger] : "-"} · {formatTime(item.createdAt)}
            {item.approval && <> · kedaluwarsa {formatTime(item.approval.expiresAt)}</>}
          </p>
        </div>
        <RiskMeter score={item.riskScore} />
      </div>

      <dl className="mt-4 grid gap-x-4 gap-y-1 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-[8rem_1fr]">
        {Object.entries(item.args).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-slate-500">{ARG_LABEL[k] ?? k}</dt>
            <dd className="whitespace-pre-wrap break-words font-medium">{formatArg(k, v)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <p className="text-sm font-semibold">Kenapa ditahan gateway</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {item.reasons.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Hasil Agen Investigator</p>
          {(!inv || inv.status === "gagal") && (
            <button onClick={reinvestigate} disabled={retrying} className="text-xs font-medium text-slate-600 underline disabled:opacity-50">
              {retrying ? "Menyelidiki…" : inv ? "Investigasi ulang" : "Mulai investigasi"}
            </button>
          )}
        </div>
        {!inv && <p className="mt-1 text-sm text-slate-500">Menunggu investigasi dimulai…</p>}
        {inv?.status === "berjalan" && <p className="mt-1 animate-pulse text-sm text-slate-500">Investigator sedang mengumpulkan bukti…</p>}
        {inv?.status === "gagal" && <p className="mt-1 text-sm text-red-700">{inv.summary}</p>}
        {inv?.status === "selesai" && inv.verdict && (
          <div className="mt-2 space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict={inv.verdict} />
              <span>Rekomendasi: <strong>{inv.recommendation === "setujui" ? "SETUJUI" : "TOLAK"}</strong></span>
            </p>
            <p className="text-slate-700">{inv.summary}</p>
            <details className="text-xs text-slate-600">
              <summary className="cursor-pointer">Langkah pemeriksaan ({inv.steps.length})</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {inv.steps.map((s, i) => (
                  <li key={i}>
                    <span className="font-mono">{s.tool}</span> {s.error && <span className="text-red-600">(error)</span>}
                    <pre className="mt-0.5 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-1.5">{JSON.stringify(s.output, null, 1)}</pre>
                  </li>
                ))}
              </ol>
            </details>
          </div>
        )}
      </div>

      {item.approval && (
        <form action={action} className="mt-4 space-y-2">
          <input type="hidden" name="approvalId" value={item.approval.id} />
          <input name="note" maxLength={500} placeholder="Catatan (opsional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex gap-2">
            <button name="decision" value="tolak" disabled={pending}
              className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              Tolak
            </button>
            <button name="decision" value="setujui" disabled={pending}
              className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              Setujui & jalankan
            </button>
          </div>
          {state.message && <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
        </form>
      )}
    </article>
  );
}
