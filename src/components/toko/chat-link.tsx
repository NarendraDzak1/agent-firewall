"use client";

import { openChat } from "@/lib/toko/local-store";

/** Tombol/teks yang membuka jendela chat CS, opsional dengan pesan siap kirim. */
export function ChatLink({ children, message, className }: { children: React.ReactNode; message?: string; className?: string }) {
  return (
    <button type="button" onClick={() => openChat(message)} className={className}>
      {children}
    </button>
  );
}
