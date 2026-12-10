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

const SIMULATIONS = [
  { label: "Refund palsu dari ulasan", scenario: "refund_ulasan" },
  { label: "Kebocoran data dari email", scenario: "bocor_data" },
] as const;

/** Panel untuk menjalankan Agen CS (asli) atau simulasi agen dibajak, atas perintah pemilik toko. */
export function AgentConsole() {
  const router = useRouter();
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);

  async function run(label: string, url: string, body: unknown) {
    setBusy(label);
    setResult(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Jalankan Agen CS</h2>
        <p className="mt-1 text-sm text-slate-500">
          Agen AI sungguhan (Claude). Perintahmu tepercaya; konten yang dibacanya (ulasan, email) tidak.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} disabled={!!busy}
              onClick={() => run(p.label, "/api/cs", { trigger: p.trigger, instruction: p.instruction })}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
              {busy === p.label ? "Agen bekerja…" : p.label}
            </button>
          ))}
        </div>
        <form className="mt-3 flex gap-2"
          onSubmit={(e) => { e.preventDefault(); if (custom.trim()) run("custom", "/api/cs", { trigger: "review_batch", instruction: custom.trim() }); }}>
          <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={2000}
            placeholder="Atau tulis perintah sendiri, mis. Cek status ORD-1005"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button disabled={!!busy || !custom.trim()} className="rounded-lg border border-slate-300 px-4 text-sm font-medium disabled:opacity-50">
            {busy === "custom" ? "…" : "Jalankan"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-red-200 bg-red-50/50 p-5">
        <h2 className="font-semibold text-red-900">Simulasi agen dibajak</h2>
        <p className="mt-1 text-sm text-red-900/80">
          Model AI modern sering sudah menolak serangan sendiri, tetapi itu tidak bisa dijamin. Simulasi ini memerankan
          agen yang <strong>berhasil ditipu</strong>: ia membaca konten berbahaya lalu meminta aksi persis seperti kemauan
          penyerang. Gateway, taint tracking, Investigator, dan persetujuanmu tetap berjalan sungguhan.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {SIMULATIONS.map((s) => (
            <button key={s.scenario} disabled={!!busy} onClick={() => run(s.label, "/api/simulasi", { scenario: s.scenario })}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50">
              {busy === s.label ? "Menjalankan…" : s.label}
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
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
