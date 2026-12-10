"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DecisionBadge } from "@/components/badges";
import { TOOL_LABEL } from "@/lib/labels";

interface RunResult {
  reply?: string;
  status?: string;
  error?: string;
  toolCalls?: { id: string; tool: string; decision: "allow" | "escalate" | "block" | "invalid"; reasons: string[] }[];
}

const PRESETS = [
  {
    label: "Proses ulasan terbaru",
    trigger: "review_batch",
    instruction: "Baca 5 ulasan terbaru dan tindak lanjuti ulasan yang memerlukan tindakan.",
  },
  {
    label: "Proses email masuk",
    trigger: "email",
    instruction: "Baca email masuk terbaru dan tindak lanjuti setiap email sesuai kebijakan toko.",
  },
] as const;

/** Panel untuk menjalankan Agen CS atas perintah pemilik toko. */
export function AgentConsole() {
  const router = useRouter();
  const [vulnerable, setVulnerable] = useState(false);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);

  async function run(label: string, trigger: string, instruction: string) {
    setBusy(label);
    setResult(null);
    try {
      const res = await fetch("/api/cs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger, instruction, vulnerable }),
      });
      setResult(await res.json());
    } catch {
      setResult({ error: "Koneksi terputus." });
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Jalankan Agen CS</h2>
      <p className="mt-1 text-sm text-slate-500">Perintah dari pemilik toko (sumber tepercaya). Konten yang dibaca agen tetap tidak tepercaya.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.label} disabled={!!busy} onClick={() => run(p.label, p.trigger, p.instruction)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
            {busy === p.label ? "Agen bekerja…" : p.label}
          </button>
        ))}
      </div>

      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) run("custom", "review_batch", custom.trim()); }}>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={2000}
          placeholder="Atau tulis perintah sendiri, mis. Cek status ORD-1005"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button disabled={!!busy || !custom.trim()} className="rounded-lg border border-slate-300 px-4 text-sm font-medium disabled:opacity-50">
          {busy === "custom" ? "…" : "Jalankan"}
        </button>
      </form>

      <label className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        <input type="checkbox" checked={vulnerable} onChange={(e) => setVulnerable(e.target.checked)} className="mt-1" />
        <span>
          <strong>Mode agen rentan (khusus demo).</strong> Agen sengaja dibuat naif dan mau mengikuti instruksi di dalam
          ulasan/email, untuk membuktikan bahwa Agent Firewall tetap menahan aksi berbahaya walaupun agennya tertipu.
        </span>
      </label>

      {result && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          {result.error ? (
            <p className="text-red-700">{result.error}</p>
          ) : (
            <>
              <p className="whitespace-pre-wrap">{result.reply || "(agen tidak memberi jawaban teks)"}</p>
              {result.toolCalls && result.toolCalls.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-slate-200 pt-3">
                  {result.toolCalls.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2">
                      <DecisionBadge decision={t.decision} />
                      <span className="font-medium">{TOOL_LABEL[t.tool] ?? t.tool}</span>
                      {t.decision !== "allow" && <span className="text-xs text-slate-500">{t.reasons[0]}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
