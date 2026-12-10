"use client";

import { useActionState } from "react";
import { resetDemo, type ActionState } from "@/app/dashboard/actions";

export function ResetButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(resetDemo, {});
  return (
    <form action={action} className="flex items-center gap-3">
      <button disabled={pending} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
        {pending ? "Mereset…" : "↺ Reset data demo"}
      </button>
      {state.message && <span className={`text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</span>}
    </form>
  );
}
