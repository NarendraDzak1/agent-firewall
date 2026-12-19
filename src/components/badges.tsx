import { DECISION_LABEL } from "@/lib/labels";

const DECISION_STYLE = {
  allow: "bg-aman-muda text-aman",
  escalate: "bg-tahan-muda text-tahan",
  block: "bg-blokir-muda text-blokir",
} as const;

export function DecisionBadge({ decision }: { decision: keyof typeof DECISION_STYLE | "invalid" }) {
  if (decision === "invalid") {
    return <span className="rounded-full bg-garis/60 px-2.5 py-0.5 text-xs font-medium text-tanah-muda">Tidak valid</span>;
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${DECISION_STYLE[decision]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {DECISION_LABEL[decision]}
    </span>
  );
}

const VERDICT_STYLE = {
  aman: "bg-aman",
  mencurigakan: "bg-tahan",
  berbahaya: "bg-blokir",
} as const;

export function VerdictBadge({ verdict }: { verdict: keyof typeof VERDICT_STYLE }) {
  return (
    <span className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-krem ${VERDICT_STYLE[verdict]}`}>
      {verdict}
    </span>
  );
}

export function RiskMeter({ score }: { score: number }) {
  const color = score >= 70 ? "bg-blokir" : score >= 40 ? "bg-tahan" : "bg-aman";
  return (
    <div className="flex items-center gap-2" title={`Skor risiko ${score}/100`}>
      <span className="font-mono text-[10px] uppercase tracking-wider text-tanah-muda">Risiko</span>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-garis">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(score, 4)}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-tanah-muda">{score}</span>
    </div>
  );
}
