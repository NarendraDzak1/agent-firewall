"use client";

import { useActionState } from "react";
import { updatePolicy, type ActionState } from "@/app/dashboard/actions";
import { DecisionBadge } from "@/components/badges";
import type { PolicyView } from "@/lib/dashboard/queries";
import { TOOL_LABEL } from "@/lib/labels";

export function PolicyRow({ policy }: { policy: PolicyView }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updatePolicy, {});
  const numeric = typeof policy.condition.value === "number";
  return (
    <form action={action} className={`rounded-2xl border border-garis bg-kertas p-4 transition ${policy.enabled ? "" : "opacity-60"}`}>
      <input type="hidden" name="id" value={policy.id} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-tanah-muda">#{policy.priority}</span>
            <p className="font-semibold">{policy.name}</p>
            <DecisionBadge decision={policy.action} />
          </div>
          <p className="mt-1 text-sm text-tanah/80">{policy.description}</p>
          <p className="mt-1 text-xs text-tanah-muda">
            Tool: <span className="font-mono">{policy.toolName === "*" ? "semua tool" : TOOL_LABEL[policy.toolName] ?? policy.toolName}</span>
            {policy.condition.field && (
              <> · Syarat: <span className="font-mono">{policy.condition.field} {policy.condition.op} {numeric ? "" : JSON.stringify(policy.condition.value)}</span></>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-garis/70 pt-3 sm:border-0 sm:pt-0">
          {numeric && (
            <label className="text-sm">
              Rp <input name="value" defaultValue={policy.condition.value as number} inputMode="numeric"
                className="w-32 rounded-lg border border-garis bg-kertas px-2 py-1 font-mono text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
            </label>
          )}
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-hutan" name="enabled" defaultChecked={policy.enabled} /> Aktif
          </label>
          <button disabled={pending} className="rounded-full bg-hutan px-3 py-1.5 text-sm font-medium text-krem disabled:opacity-50">
            {pending ? "…" : "Simpan"}
          </button>
        </div>
      </div>
      {state.message && <p className={`mt-2 text-xs ${state.ok ? "text-aman" : "text-blokir"}`}>{state.message}</p>}
    </form>
  );
}
