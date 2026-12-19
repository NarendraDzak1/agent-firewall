"use client";

import { useActionState } from "react";
import { resetDemo, type ActionState } from "@/app/dashboard/actions";
import { ResetIcon } from "@/components/toko/icons";

export function ResetButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(resetDemo, {});
  return (
    <form action={action} className="flex items-center gap-3">
      <button disabled={pending} className="rounded-full border border-garis bg-kertas px-4 py-2 text-sm font-medium text-tanah hover:border-hutan/40 hover:bg-krem disabled:opacity-50">
        <span className="inline-flex items-center gap-2"><ResetIcon className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />{pending ? "Mereset…" : "Reset data demo"}</span>
      </button>
      {state.message && <span className={`text-xs ${state.ok ? "text-aman" : "text-blokir"}`}>{state.message}</span>}
    </form>
  );
}
