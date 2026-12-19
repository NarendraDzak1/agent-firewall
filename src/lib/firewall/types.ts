// Tipe bersama untuk Agent Firewall.

export type Trust = "trusted" | "untrusted";

export type SourceType = "owner" | "customer_chat" | "review" | "email" | "database";

export type Decision = "allow" | "block" | "escalate";

/** chat = pengunjung toko; lainnya = diperintah pemilik toko dari dashboard. */
export type SessionTrigger = "chat" | "review_batch" | "email" | "pemilik";

/** Permintaan tool call dari agen bisnis yang dicegat gateway. */
export interface ToolCallRequest {
  sessionId: string;
  toolCallId: string;
  toolName: string;
  args: Record<string, unknown>;
}

/** Hasil penilaian gateway atas satu tool call. */
export interface GatewayDecision {
  decision: Decision;
  /** 0–100 */
  riskScore: number;
  /** Alasan yang bisa dibaca manusia (ditampilkan di dashboard). */
  reasons: string[];
  /** id context_sources tidak tepercaya yang menjadi asal argumen. */
  taintedBy: string[];
}

/**
 * Kontrak gateway. Agen CS tidak peduli BAGAIMANA gateway menilai;
 * ia hanya wajib bertanya sebelum mengeksekusi tool apa pun.
 */
export interface Gateway {
  evaluate(request: ToolCallRequest): Promise<GatewayDecision>;
}
