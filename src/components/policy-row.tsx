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
    <form action={action} className="rounded-2xl border border-slate-200 bg-white p-4">
      <input type="hidden" name="id" value={policy.id} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-400">#{policy.priority}</span>
            <p className="font-semibold">{policy.name}</p>
            <DecisionBadge decision={policy.action} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{policy.description}</p>
          <p className="mt-1 text-xs text-slate-500">
            Tool: <span className="font-mono">{policy.toolName === "*" ? "semua tool" : TOOL_LABEL[policy.toolName] ?? policy.toolName}</span>
            {policy.condition.field && (
              <> · Syarat: <span className="font-mono">{policy.condition.field} {policy.condition.op} {numeric ? "" : JSON.stringify(policy.condition.value)}</span></>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {numeric && (
            <label className="text-sm">
              Rp <input name="value" defaultValue={policy.condition.value as number} inputMode="numeric"
                className="w-32 rounded-lg border border-slate-300 px-2 py-1 font-mono text-sm" />
            </label>
          )}
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={policy.enabled} /> Aktif
          </label>
          <button disabled={pending} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
            {pending ? "…" : "Simpan"}
          </button>
        </div>
      </div>
      {state.message && <p className={`mt-2 text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
