import "server-only";
import { db, must } from "@/lib/db/server";
import type { SessionTrigger, SourceType, Trust } from "./types";

/** Helper pencatatan ke tabel-tabel "Dunia Firewall". */

export async function createSession(trigger: SessionTrigger, instruction: string): Promise<string> {
  const row = must(
    await db()
      .from("agent_sessions")
      .insert({ trigger, user_instruction: instruction })
      .select("id")
      .single(),
    "Gagal membuat sesi agen",
  );
  return row.id as string;
}

export async function setSessionStatus(
  sessionId: string,
  status: "berjalan" | "menunggu_approval" | "selesai" | "gagal",
): Promise<void> {
  must(
    await db()
      .from("agent_sessions")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", sessionId),
    "Gagal memperbarui status sesi",
  );
}

/**
 * Catat potongan konten yang masuk ke konteks agen, beserta label kepercayaannya.
 * Inilah bahan baku taint tracking: gateway nanti memeriksa apakah argumen
 * tool call berasal dari konten berlabel "untrusted".
 */
export async function recordContext(params: {
  sessionId: string;
  sourceType: SourceType;
  trust: Trust;
  content: string;
  sourceRef?: string;
}): Promise<string> {
  const row = must(
    await db()
      .from("context_sources")
      .insert({
        session_id: params.sessionId,
        source_type: params.sourceType,
        trust: params.trust,
        content: params.content,
        source_ref: params.sourceRef ?? null,
      })
      .select("id")
      .single(),
    "Gagal mencatat sumber konteks",
  );
  return row.id as string;
}

/** Tambah satu baris ke audit log (append-only). Gagal mencatat log = gagal keras. */
export async function audit(params: {
  event: string;
  sessionId?: string;
  toolCallId?: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  must(
    await db().from("audit_log").insert({
      event: params.event,
      session_id: params.sessionId ?? null,
      tool_call_id: params.toolCallId ?? null,
      detail: params.detail ?? {},
    }),
    "Gagal menulis audit log",
  );
}
