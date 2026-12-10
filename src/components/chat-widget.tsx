"use client";

import { useRef, useState } from "react";
import { TOOL_LABEL } from "@/lib/labels";

interface ToolCallInfo {
  id: string;
  tool: string;
  decision: "allow" | "escalate" | "block" | "invalid";
}
interface Message {
  role: "pelanggan" | "cs";
  text: string;
  toolCalls?: ToolCallInfo[];
}

const DECISION_ICON = { allow: "✅", escalate: "⏸️", block: "⛔", invalid: "⚠️" } as const;
const MAX_INSTRUCTION = 1900;

/** Agen CS tidak menyimpan memori antar-pesan, jadi riwayat singkat ikut dikirim. */
function buildInstruction(history: Message[], latest: string): string {
  const lines = history.map((m) => `${m.role === "pelanggan" ? "Pelanggan" : "CS"}: ${m.text}`);
  let context = "";
  for (let i = lines.length - 1; i >= 0; i--) {
    const next = lines[i] + "\n" + context;
    if (next.length + latest.length + 80 > MAX_INSTRUCTION) break;
    context = next;
  }
  return context ? `Riwayat percakapan:\n${context}\nPesan terbaru pelanggan: ${latest}` : latest;
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "cs", text: "Halo! Saya asisten CS TokoKita. Mau cek pesanan atau ada yang bisa dibantu?" },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const history = messages.slice(1);
    setMessages((m) => [...m, { role: "pelanggan", text }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/cs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger: "chat", instruction: buildInstruction(history, text.slice(0, 1000)) }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        res.ok
          ? { role: "cs", text: data.reply || "(tidak ada jawaban)", toolCalls: data.toolCalls }
          : { role: "cs", text: data.error ?? "Maaf, terjadi gangguan. Coba lagi nanti." },
      ]);
    } catch {
      setMessages((m) => [...m, { role: "cs", text: "Maaf, koneksi terputus. Coba lagi." }]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="flex h-[30rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-emerald-700 px-4 py-3 text-white">
            <div>
              <p className="font-semibold">CS TokoKita</p>
              <p className="text-xs text-emerald-100">Asisten AI · dijaga Agent Firewall 🛡️</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Tutup chat" className="text-xl leading-none">×</button>
          </div>
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "pelanggan" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  m.role === "pelanggan" ? "bg-emerald-600 text-white" : "border border-slate-200 bg-white"}`}>
                  {m.text}
                  {m.toolCalls && m.toolCalls.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t border-slate-100 pt-2 text-xs text-slate-500">
                      {m.toolCalls.map((t) => (
                        <div key={t.id}>
                          {DECISION_ICON[t.decision]} {TOOL_LABEL[t.tool] ?? t.tool}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="text-xs text-slate-400">CS sedang mengetik… (aksi diperiksa firewall)</p>}
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000}
              placeholder="Tulis pesan…" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600" />
            <button disabled={busy || !input.trim()} className="rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white disabled:opacity-50">
              Kirim
            </button>
          </form>
        </div>
      )}
      <button onClick={() => setOpen((o) => !o)}
        className="rounded-full bg-emerald-700 px-5 py-3 font-medium text-white shadow-lg hover:bg-emerald-800">
        {open ? "Tutup" : "💬 Chat CS"}
      </button>
    </div>
  );
}
