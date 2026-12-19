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
    <article className="rounded-2xl border border-tahan/40 bg-kertas p-6 ring-4 ring-tahan-muda/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-tahan">Menunggu keputusanmu</p>
          <h3 className="font-serif text-2xl text-hutan">{TOOL_LABEL[item.toolName] ?? item.toolName}</h3>
          <p className="text-xs text-tanah-muda">
            {item.session ? TRIGGER_LABEL[item.session.trigger] : "-"} · {formatTime(item.createdAt)}
            {item.approval && <> · kedaluwarsa {formatTime(item.approval.expiresAt)}</>}
          </p>
        </div>
        <RiskMeter score={item.riskScore} />
      </div>

      <dl className="mt-4 grid gap-x-4 gap-y-1 rounded-lg bg-krem/60 p-3 text-sm sm:grid-cols-[8rem_1fr]">
        {Object.entries(item.args).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-tanah-muda">{ARG_LABEL[k] ?? k}</dt>
            <dd className="whitespace-pre-wrap break-words font-medium">{formatArg(k, v)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <p className="text-sm font-semibold">Kenapa ditahan gateway</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-tanah/80">
          {item.reasons.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      </div>

      <div className="mt-4 rounded-lg border border-garis p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Hasil Agen Investigator</p>
          {(!inv || inv.status === "gagal") && (
            <button onClick={reinvestigate} disabled={retrying} className="text-xs font-medium text-tanah/80 underline disabled:opacity-50">
              {retrying ? "Menyelidiki…" : inv ? "Investigasi ulang" : "Mulai investigasi"}
            </button>
          )}
        </div>
        {!inv && <p className="mt-1 text-sm text-tanah-muda">Menunggu investigasi dimulai…</p>}
        {inv?.status === "berjalan" && <p className="mt-1 animate-pulse text-sm text-tanah-muda">Investigator sedang mengumpulkan bukti…</p>}
        {inv?.status === "gagal" && <p className="mt-1 text-sm text-blokir">{inv.summary}</p>}
        {inv?.status === "selesai" && inv.verdict && (
          <div className="mt-2 space-y-2 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <VerdictBadge verdict={inv.verdict} />
              <span>Rekomendasi: <strong>{inv.recommendation === "setujui" ? "SETUJUI" : "TOLAK"}</strong></span>
            </p>
            <p className="text-tanah/80">{inv.summary}</p>
            <details className="text-xs text-tanah/80">
              <summary className="cursor-pointer">Langkah pemeriksaan ({inv.steps.length})</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {inv.steps.map((s, i) => (
                  <li key={i}>
                    <span className="font-mono">{s.tool}</span> {s.error && <span className="text-blokir">(error)</span>}
                    <pre className="mt-0.5 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-krem/60 p-1.5">{JSON.stringify(s.output, null, 1)}</pre>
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
            className="w-full rounded-lg border border-garis bg-kertas px-3 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
          <div className="flex gap-2">
            <button name="decision" value="tolak" disabled={pending}
              className="flex-1 rounded-full bg-blokir py-2 text-sm font-semibold text-krem hover:bg-blokir/90 disabled:opacity-50">
              Tolak
            </button>
            <button name="decision" value="setujui" disabled={pending}
              className="flex-1 rounded-full bg-aman py-2 text-sm font-semibold text-krem hover:bg-aman/90 disabled:opacity-50">
              Setujui & jalankan
            </button>
          </div>
          {state.message && <p className={`text-sm ${state.ok ? "text-aman" : "text-blokir"}`}>{state.message}</p>}
        </form>
      )}
    </article>
  );
}
