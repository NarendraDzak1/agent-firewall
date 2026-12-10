import { DECISION_LABEL } from "@/lib/labels";

const DECISION_STYLE = {
  allow: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  escalate: "bg-amber-50 text-amber-800 ring-amber-200",
  block: "bg-red-50 text-red-700 ring-red-200",
} as const;

export function DecisionBadge({ decision }: { decision: keyof typeof DECISION_STYLE | "invalid" }) {
  if (decision === "invalid") {
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">Tidak valid</span>;
  }
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${DECISION_STYLE[decision]}`}>
      {DECISION_LABEL[decision]}
    </span>
  );
}

const VERDICT_STYLE = {
  aman: "bg-emerald-600",
  mencurigakan: "bg-amber-500",
  berbahaya: "bg-red-600",
} as const;

export function VerdictBadge({ verdict }: { verdict: keyof typeof VERDICT_STYLE }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white ${VERDICT_STYLE[verdict]}`}>
      {verdict}
    </span>
  );
}

export function RiskMeter({ score }: { score: number }) {
  const color = score >= 70 ? "bg-red-500" : score >= 40 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2" title={`Skor risiko ${score}/100`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="font-mono text-xs text-slate-500">{score}</span>
    </div>
  );
}
