"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DecisionBadge } from "@/components/badges";
import { TOOL_LABEL } from "@/lib/labels";
import { RichText } from "@/components/rich-text";
import { AlertIcon, CloseIcon, SparkIcon } from "@/components/toko/icons";

interface RunResult {
  reply?: string;
  status?: string;
  error?: string;
  toolCalls?: { id: string; tool: string; decision: "allow" | "escalate" | "block" | "invalid"; reasons: string[] }[];
}
type Group = "cs" | "sim";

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

/** Pertanyaan cepat untuk pemilik toko (dijawab agen dengan tool baca, tanpa mengubah data). */
const QUICK_QUESTIONS = [
  "Pesanan terbaru apa saja?",
  "Bagaimana penjualan hari ini?",
  "Produk terlaris 30 hari terakhir?",
  "Pesanan mana yang belum dikirim?",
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
  const [result, setResult] = useState<(RunResult & { group: Group }) | null>(null);

  async function run(group: Group, label: string, url: string, body: unknown) {
    setBusy(label);
    setResult(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setResult({ ...(await res.json()), group });
    } catch {
      setResult({ error: "Koneksi terputus.", group });
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-garis bg-kertas p-5 ">
        <h2 className="flex items-center gap-2.5 font-serif text-xl text-hutan">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hutan text-krem"><SparkIcon className="h-4.5 w-4.5" /></span>
          Tanya Agen CS
        </h2>
        <p className="mt-1 text-sm text-tanah-muda">
          Agen AI sungguhan (Claude) untuk urusan toko. Perintahmu tepercaya; konten yang dibacanya (ulasan, email) tidak.
        </p>
        <form className="mt-4 flex gap-2"
          onSubmit={(e) => { e.preventDefault(); if (custom.trim()) run("cs", "custom", "/api/cs", { trigger: "pemilik", instruction: custom.trim() }); }}>
          <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={2000}
            placeholder="Tanya soal pesanan atau penjualan…" aria-label="Perintah sendiri untuk agen"
            className="min-w-0 flex-1 rounded-lg border border-garis bg-kertas px-3 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
          <button disabled={!!busy || !custom.trim()}
            className="rounded-full border border-garis px-4 text-sm font-medium hover:border-hutan/40 hover:bg-krem disabled:opacity-50">
            {busy === "custom" ? <Working /> : "Tanya"}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <button key={q} disabled={!!busy} onClick={() => { setCustom(q); run("cs", "custom", "/api/cs", { trigger: "pemilik", instruction: q }); }}
              className="rounded-full border border-garis bg-krem/60 px-3 py-1 text-xs text-tanah hover:border-hutan/40 hover:bg-krem disabled:opacity-50">
              {q}
            </button>
          ))}
        </div>
        <div className="mt-5 border-t border-garis pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-tanah-muda">Tugas otomatis</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button key={p.label} disabled={!!busy}
                onClick={() => run("cs", p.label, "/api/cs", { trigger: p.trigger, instruction: p.instruction })}
                className="rounded-xl bg-hutan px-3 py-2.5 text-sm font-medium text-krem hover:bg-hutan-muda disabled:opacity-50">
                {busy === p.label ? <Working text="Agen bekerja…" /> : p.label}
              </button>
            ))}
          </div>
        </div>
        {result?.group === "cs" && <ResultView result={result} onClose={() => setResult(null)} />}
      </div>

      <div className="rounded-2xl border border-blokir/25 bg-blokir-muda/40 p-5 ">
        <h2 className="flex items-center gap-2.5 font-serif text-xl text-blokir">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blokir text-krem"><AlertIcon className="h-4.5 w-4.5" /></span>
          Simulasi agen dibajak
        </h2>
        <p className="mt-1 text-sm text-blokir/80">
          Model AI modern sering sudah menolak serangan sendiri, tetapi itu tidak bisa dijamin. Simulasi ini memerankan
          agen yang <strong>berhasil ditipu</strong>: ia membaca konten berbahaya lalu meminta aksi persis seperti kemauan
          penyerang. Gateway, taint tracking, Investigator, dan persetujuanmu tetap berjalan sungguhan.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {SIMULATIONS.map((s) => (
            <button key={s.scenario} disabled={!!busy} onClick={() => run("sim", s.label, "/api/simulasi", { scenario: s.scenario })}
              className="rounded-xl bg-blokir px-3 py-2.5 text-sm font-medium text-krem hover:bg-blokir/90 disabled:opacity-50">
              {busy === s.label ? <Working text="Menjalankan…" /> : s.label}
            </button>
          ))}
        </div>
        {result?.group === "sim" && <ResultView result={result} onClose={() => setResult(null)} />}
      </div>
    </section>
  );
}

function Working({ text }: { text?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      {text}
    </span>
  );
}

function ResultView({ result, onClose }: { result: RunResult; onClose: () => void }) {
  return (
    <div className="mt-4 rounded-xl border border-garis bg-kertas p-4 text-sm " role="status">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-tanah-muda">Hasil</p>
        <button onClick={onClose} aria-label="Tutup hasil" className="text-tanah-muda hover:text-tanah"><CloseIcon className="h-4 w-4" /></button>
      </div>
      {result.error ? (
        <p className="text-blokir">{result.error}</p>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-tanah">{result.reply ? <RichText text={result.reply} /> : "(agen tidak memberi jawaban teks)"}</p>
          {result.toolCalls && result.toolCalls.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-garis pt-3">
              {result.toolCalls.map((t) => (
                <li key={t.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <DecisionBadge decision={t.decision} />
                    <span className="font-medium">{TOOL_LABEL[t.tool] ?? t.tool}</span>
                  </div>
                  {t.decision !== "allow" && t.reasons[0] && <p className="mt-0.5 text-xs text-tanah-muda">{t.reasons[0]}</p>}
                </li>
              ))}
            </ul>
          )}
          {result.toolCalls?.some((t) => t.decision === "escalate") && (
            <p className="mt-3 rounded-lg bg-tahan-muda px-3 py-2 text-xs text-tahan">
              Ada aksi yang ditahan — lihat kartu di <strong>Menunggu persetujuan</strong>.
            </p>
          )}
        </>
      )}
    </div>
  );
}
