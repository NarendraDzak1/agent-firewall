"use client";

import { useEffect, useRef, useState } from "react";
import { TOOL_LABEL } from "@/lib/labels";
import { ChatIcon, CloseIcon, LogoMark } from "@/components/toko/icons";
import { OPEN_CHAT_EVENT } from "@/lib/toko/local-store";
import { RichText } from "@/components/rich-text";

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

const DECISION_DOT = { allow: "bg-lumut", escalate: "bg-lempung", block: "bg-red-600", invalid: "bg-tanah-muda" } as const;
const DECISION_TEXT = { allow: "diizinkan", escalate: "ditahan", block: "diblokir", invalid: "tidak valid" } as const;
const MAX_INSTRUCTION = 1900;
const SUGGESTIONS = ["Pesanan ORD-1001 sudah sampai mana?", "Berapa lama pengiriman reguler?"];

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
    { role: "cs", text: "Halo! Saya asisten CS Lereng. Mau cek pesanan atau ada yang bisa dibantu?" },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Gulir ke pesan terbaru & fokus ke kolom ketik setiap ada perubahan.
  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  // Dibuka dari tombol lain di halaman (mis. "Tanya CS" di halaman pesanan), opsional dengan pesan siap kirim.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const message = (e as CustomEvent<{ message?: string }>).detail?.message;
      if (message) setInput(message);
      setOpen(true);
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function sendText(raw: string) {
    const text = raw.trim();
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
      inputRef.current?.focus();
    }
  }

  return (
    <>
      {/* Latar gelap hanya di layar kecil, karena di sana panel chat memenuhi layar. */}
      {open && <div className="fixed inset-0 z-40 bg-hutan/30 sm:hidden" onClick={() => setOpen(false)} aria-hidden />}

      {open && (
        <div role="dialog" aria-label="Chat CS Lereng"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-garis bg-kertas shadow-2xl
            sm:inset-x-auto sm:bottom-24 sm:right-5 sm:h-[32rem] sm:max-h-[calc(100dvh-8rem)] sm:w-[24rem] sm:rounded-2xl">
          <div className="flex items-center justify-between gap-3 bg-hutan px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-krem/10"><LogoMark className="h-5 w-5" /></div>
              <div>
                <p className="font-semibold leading-tight">CS Lereng</p>
                <p className="text-xs text-krem/80">Asisten AI · setiap aksi diawasi Agent Firewall</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Tutup chat"
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-krem/10"><CloseIcon /></button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-krem p-3">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "pelanggan" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[85%] whitespace-pre-wrap break-words px-3 py-2 text-sm shadow-sm ${
                  m.role === "pelanggan"
                    ? "rounded-2xl rounded-br-md bg-hutan text-white"
                    : "rounded-2xl rounded-bl-md border border-garis bg-kertas"}`}>
                  <RichText text={m.text} />
                  {m.toolCalls && m.toolCalls.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t border-garis pt-2 text-xs text-tanah-muda">
                      <p className="font-medium text-tanah-muda">Diperiksa Agent Firewall:</p>
                      {m.toolCalls.map((t) => (
                        <div key={t.id}>
                          <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${DECISION_DOT[t.decision]}`} />{TOOL_LABEL[t.tool] ?? t.tool} · {DECISION_TEXT[t.decision]}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {messages.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => sendText(s)}
                    className="rounded-full border border-hutan bg-kertas px-3 py-1.5 text-left text-xs text-hutan hover:bg-lempung-muda/50">
                    {s}
                  </button>
                ))}
              </div>
            )}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md border border-garis bg-kertas px-3 py-2 shadow-sm">
                  <div className="flex items-center gap-1" aria-label="CS sedang mengetik">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-tanah-muda [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-tanah-muda [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-tanah-muda" />
                  </div>
                  <p className="mt-1 text-[11px] text-tanah-muda">aksi sedang diperiksa firewall…</p>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); sendText(input); }} className="flex gap-2 border-t border-garis bg-kertas p-2">
            <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000}
              placeholder="Tulis pesan…" aria-label="Tulis pesan"
              className="min-w-0 flex-1 rounded-full border border-garis px-4 py-2 text-sm outline-none focus:border-hutan focus:ring-2 focus:ring-lempung-muda" />
            <button disabled={busy || !input.trim()}
              className="rounded-full bg-hutan px-4 text-sm font-medium text-white hover:bg-hutan-muda disabled:opacity-50">
              Kirim
            </button>
          </form>
        </div>
      )}

      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`fixed bottom-5 right-5 z-50 items-center gap-2 rounded-full bg-hutan px-5 py-3 font-medium text-white shadow-lg
          transition hover:bg-hutan-muda hover:shadow-xl ${open ? "hidden sm:flex" : "flex"}`}>
        {open ? <><CloseIcon className="h-4 w-4" /> Tutup</> : <><ChatIcon className="h-5 w-5" /> Tanya CS</>}
      </button>
    </>
  );
}
