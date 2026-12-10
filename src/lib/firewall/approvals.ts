import "server-only";
import { db, must } from "@/lib/db/server";
import { executeTool, isToolName } from "@/lib/agents/cs/tools";
import { audit, recordContext, setSessionStatus } from "./records";

/**
 * ALUR PERSETUJUAN MANUSIA (human-in-the-loop)
 *
 * Aksi yang ditahan gateway TIDAK PERNAH dieksekusi sampai pemilik toko
 * menekan "Setujui". Tiga jaminan:
 *  1. Sekali putus: approval "diklaim" dengan UPDATE bersyarat
 *     (status masih 'menunggu' dan belum kedaluwarsa). Klik ganda atau dua
 *     tab sekaligus tidak bisa mengeksekusi aksi yang sama dua kali.
 *  2. Kedaluwarsa: approval yang tidak diputuskan dalam batas waktu
 *     (APPROVAL_TTL_MINUTES) otomatis ditolak. Diam = tidak.
 *  3. Semua keputusan tercatat di audit log, lengkap dengan siapa yang memutuskan.
 */

export type DecideResult = { ok: true; message: string } | { ok: false; message: string };

export async function decideApproval(params: {
  approvalId: string;
  approve: boolean;
  decidedBy: string;
  note?: string;
}): Promise<DecideResult> {
  const now = new Date().toISOString();

  // 1. Klaim approval secara atomik.
  const { data: claimed, error } = await db()
    .from("approvals")
    .update({
      status: params.approve ? "disetujui" : "ditolak",
      decided_by: params.decidedBy,
      note: params.note?.trim() || null,
      decided_at: now,
    })
    .eq("id", params.approvalId)
    .eq("status", "menunggu")
    .gt("expires_at", now)
    .select("id, tool_call_id")
    .maybeSingle();
  if (error) throw new Error(`Gagal memutuskan approval: ${error.message}`);
  if (!claimed) {
    await expireStaleApprovals();
    return { ok: false, message: "Permintaan ini sudah diputuskan atau sudah kedaluwarsa." };
  }

  const toolCall = must(
    await db().from("tool_calls").select("id, session_id, tool_name, arguments").eq("id", claimed.tool_call_id).single(),
    "Gagal memuat tool call",
  );
  const sessionId = toolCall.session_id as string;
  const toolCallId = toolCall.id as string;

  // 2a. Ditolak → aksi tidak pernah dijalankan.
  if (!params.approve) {
    await updateToolCall(toolCallId, { execution_status: "rejected" });
    await audit({ event: "approval_rejected", sessionId, toolCallId, detail: { by: params.decidedBy, note: params.note ?? null } });
    await settleSession(sessionId);
    return { ok: true, message: "Aksi ditolak dan tidak dijalankan." };
  }

  // 2b. Disetujui → baru sekarang aksi dieksekusi.
  await audit({ event: "approval_granted", sessionId, toolCallId, detail: { by: params.decidedBy, note: params.note ?? null } });
  const toolName = toolCall.tool_name as string;
  if (!isToolName(toolName)) {
    await updateToolCall(toolCallId, { execution_status: "failed", result: { error: "Tool tidak dikenal" } });
    await settleSession(sessionId);
    return { ok: false, message: `Tool ${toolName} tidak dikenal, aksi tidak dijalankan.` };
  }

  try {
    const outcome = await executeTool(toolName, toolCall.arguments, toolCallId);
    for (const piece of outcome.contexts) await recordContext({ sessionId, ...piece });
    await updateToolCall(toolCallId, {
      execution_status: outcome.ok ? "executed" : "failed",
      result: outcome.result,
      executed_at: new Date().toISOString(),
    });
    await audit({ event: outcome.ok ? "tool_call_executed" : "tool_call_failed", sessionId, toolCallId, detail: outcome.result });
    await settleSession(sessionId);
    return outcome.ok
      ? { ok: true, message: "Disetujui dan aksi berhasil dijalankan." }
      : { ok: false, message: `Disetujui, tetapi aksi gagal: ${String(outcome.result.error ?? "tidak diketahui")}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await updateToolCall(toolCallId, { execution_status: "failed", result: { error: message } });
    await audit({ event: "tool_call_failed", sessionId, toolCallId, detail: { error: message } });
    await settleSession(sessionId);
    return { ok: false, message: "Disetujui, tetapi terjadi kesalahan sistem saat menjalankan aksi." };
  }
}

/** Tolak otomatis semua approval yang melewati batas waktu. */
export async function expireStaleApprovals(): Promise<number> {
  const now = new Date().toISOString();
  const expired = must(
    await db()
      .from("approvals")
      .update({ status: "kedaluwarsa", decided_at: now, decided_by: "sistem (batas waktu)" })
      .eq("status", "menunggu")
      .lte("expires_at", now)
      .select("tool_call_id, tool_calls(session_id)"),
    "Gagal memproses approval kedaluwarsa",
  );
  const sessions = new Set<string>();
  for (const row of expired) {
    const tc = row.tool_calls as unknown as { session_id: string } | null;
    await updateToolCall(row.tool_call_id as string, { execution_status: "rejected" });
    await audit({ event: "approval_expired", sessionId: tc?.session_id, toolCallId: row.tool_call_id as string });
    if (tc) sessions.add(tc.session_id);
  }
  for (const s of sessions) await settleSession(s);
  return expired.length;
}

/** Sesi selesai jika tak ada lagi approval yang menunggu. */
async function settleSession(sessionId: string): Promise<void> {
  const { count, error } = await db()
    .from("approvals")
    .select("id, tool_calls!inner(session_id)", { count: "exact", head: true })
    .eq("status", "menunggu")
    .eq("tool_calls.session_id", sessionId);
  if (error) throw new Error(`Gagal memeriksa sesi: ${error.message}`);
  if (!count) await setSessionStatus(sessionId, "selesai");
}

async function updateToolCall(id: string, fields: Record<string, unknown>): Promise<void> {
  must(await db().from("tool_calls").update(fields).eq("id", id), "Gagal memperbarui tool call");
}
