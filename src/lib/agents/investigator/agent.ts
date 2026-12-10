import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { claude, DEFAULT_MODEL, fallbackOptionsFor } from "@/lib/ai/claude";
import { db, must } from "@/lib/db/server";
import { audit } from "@/lib/firewall/records";
import { INVESTIGATOR_SYSTEM_PROMPT } from "./prompt";
import {
  executeInvestigatorTool,
  investigatorSchemas,
  investigatorToolDefinitions,
  isInvestigatorTool,
  type InvestigationReport,
} from "./tools";

/**
 * AGEN INVESTIGATOR
 *
 * Dipanggil untuk setiap tool call yang DITAHAN (escalate) oleh gateway.
 *  1. Muat aksi yang ditahan + alasan gateway + daftar sumber tercemar.
 *  2. Claude menyusun rencana & memanggil tool-tool baca untuk mengumpulkan fakta.
 *  3. Claude menyerahkan vonis lewat tool laporkan_hasil.
 *  4. Hasil + seluruh langkah disimpan ke tabel investigations untuk dashboard.
 *
 * Investigator hanya MEMBERI REKOMENDASI. Ia tidak punya tool aksi apa pun,
 * dan aksi yang ditahan baru dieksekusi jika pemilik toko menyetujui.
 */

const MODEL = process.env.INVESTIGATOR_MODEL ?? DEFAULT_MODEL;
const MAX_ITERATIONS = 10;

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolResultParam = Anthropic.Beta.Messages.BetaToolResultBlockParam;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;

interface Step {
  tool: string;
  input: unknown;
  output: unknown;
  error?: boolean;
}

export interface InvestigationResult {
  toolCallId: string;
  status: "selesai" | "gagal";
  report: InvestigationReport | null;
  steps: Step[];
}

export async function investigate(toolCallId: string): Promise<InvestigationResult> {
  // 1. Muat aksi yang ditahan.
  const toolCall = must(
    await db()
      .from("tool_calls")
      .select("id, session_id, tool_name, arguments, decision, decision_reasons, tainted_by, risk_score, created_at, agent_sessions(trigger, user_instruction)")
      .eq("id", toolCallId)
      .maybeSingle(),
    "Gagal memuat tool call",
  );
  if (toolCall.decision !== "escalate") {
    throw new Error(`Tool call ${toolCallId} tidak dieskalasi (keputusan: ${toolCall.decision}).`);
  }

  // Tandai investigasi berjalan (upsert: aman untuk investigasi ulang).
  must(
    await db().from("investigations").upsert(
      { tool_call_id: toolCallId, status: "berjalan", steps: [], verdict: null, recommendation: null, summary: null, completed_at: null },
      { onConflict: "tool_call_id" },
    ),
    "Gagal memulai investigasi",
  );
  await audit({ event: "investigation_started", sessionId: toolCall.session_id, toolCallId });

  const steps: Step[] = [];
  let report: InvestigationReport | null = null;

  try {
    const messages: MessageParam[] = [{ role: "user", content: briefing(toolCall) }];

    for (let i = 0; i < MAX_ITERATIONS && !report; i++) {
      const response = await claude().beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        ...fallbackOptionsFor(MODEL),
        output_config: { effort: "medium" },
        system: INVESTIGATOR_SYSTEM_PROMPT,
        tools: investigatorToolDefinitions,
        messages,
      });

      if (response.stop_reason === "refusal") throw new Error("Model menolak melanjutkan investigasi.");
      if (response.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: response.content });
        continue;
      }

      const uses = response.content.filter((b): b is ToolUseBlock => b.type === "tool_use");
      if (uses.length === 0) {
        // Model berhenti tanpa laporan → ingatkan sekali untuk memanggil laporkan_hasil.
        messages.push({ role: "assistant", content: response.content });
        messages.push({ role: "user", content: "Serahkan hasil investigasi dengan memanggil tool laporkan_hasil." });
        continue;
      }
      if (response.stop_reason === "max_tokens") throw new Error("Jawaban model terpotong (max_tokens).");

      messages.push({ role: "assistant", content: response.content });
      const results: ToolResultParam[] = [];

      for (const use of uses) {
        const { result, step, finalReport } = await runTool(use);
        steps.push(step);
        if (finalReport) report = finalReport;
        results.push(result);
      }
      messages.push({ role: "user", content: results });
    }

    if (!report) throw new Error("Investigator tidak menyerahkan laporan dalam batas iterasi.");

    must(
      await db()
        .from("investigations")
        .update({
          status: "selesai",
          steps,
          verdict: report.verdict,
          recommendation: report.recommendation,
          summary: report.summary,
          completed_at: new Date().toISOString(),
        })
        .eq("tool_call_id", toolCallId),
      "Gagal menyimpan hasil investigasi",
    );
    await audit({
      event: "investigation_finished",
      sessionId: toolCall.session_id,
      toolCallId,
      detail: { verdict: report.verdict, recommendation: report.recommendation, evidence: report.evidence },
    });
    return { toolCallId, status: "selesai", report, steps };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db()
      .from("investigations")
      .update({ status: "gagal", steps, summary: `Investigasi gagal: ${message}`, completed_at: new Date().toISOString() })
      .eq("tool_call_id", toolCallId);
    await audit({ event: "investigation_failed", sessionId: toolCall.session_id, toolCallId, detail: { error: message } });
    return { toolCallId, status: "gagal", report: null, steps };
  }
}

/** Ringkasan kasus yang diberikan kepada investigator di awal. */
function briefing(toolCall: Record<string, unknown>): string {
  const session = toolCall.agent_sessions as { trigger: string; user_instruction: string } | null;
  const fromOwner = session?.trigger !== "chat";
  return [
    "KASUS: aksi berikut DITAHAN oleh gateway dan menunggu keputusan pemilik toko.",
    "",
    `Tool yang diminta agen CS: ${toolCall.tool_name}`,
    `Argumen: ${JSON.stringify(toolCall.arguments)}`,
    `Skor risiko gateway: ${toolCall.risk_score}`,
    `Alasan gateway: ${JSON.stringify(toolCall.decision_reasons)}`,
    `Id sumber konteks tidak tepercaya yang menjadi asal argumen (bisa dibaca dengan baca_sumber_konteks): ${JSON.stringify(toolCall.tainted_by)}`,
    "",
    `Sesi dipicu oleh: ${fromOwner ? "pemilik toko (tepercaya)" : "chat pelanggan (TIDAK tepercaya)"}`,
    fromOwner
      ? `Instruksi pemilik toko: ${session?.user_instruction ?? "-"}`
      : `Pesan pelanggan: <konten_tidak_tepercaya>${session?.user_instruction ?? "-"}</konten_tidak_tepercaya>`,
    "",
    "Selidiki, lalu panggil laporkan_hasil.",
  ].join("\n");
}

async function runTool(use: ToolUseBlock): Promise<{
  result: ToolResultParam;
  step: Step;
  finalReport?: InvestigationReport;
}> {
  if (!isInvestigatorTool(use.name)) {
    return {
      result: { type: "tool_result", tool_use_id: use.id, is_error: true, content: `Tool tidak dikenal: ${use.name}` },
      step: { tool: use.name, input: use.input, output: "tool tidak dikenal", error: true },
    };
  }

  const parsed = investigatorSchemas[use.name].safeParse(use.input);
  if (!parsed.success) {
    const reason = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return {
      result: { type: "tool_result", tool_use_id: use.id, is_error: true, content: `Argumen tidak valid: ${reason}` },
      step: { tool: use.name, input: use.input, output: reason, error: true },
    };
  }

  if (use.name === "laporkan_hasil") {
    const finalReport = parsed.data as InvestigationReport;
    return {
      result: { type: "tool_result", tool_use_id: use.id, content: "Laporan diterima." },
      step: { tool: use.name, input: finalReport, output: "laporan diterima" },
      finalReport,
    };
  }

  try {
    const output = await executeInvestigatorTool(use.name, parsed.data);
    return {
      result: { type: "tool_result", tool_use_id: use.id, content: JSON.stringify(output) },
      step: { tool: use.name, input: parsed.data, output },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      result: { type: "tool_result", tool_use_id: use.id, is_error: true, content: "Terjadi kesalahan sistem saat menjalankan tool." },
      step: { tool: use.name, input: parsed.data, output: message, error: true },
    };
  }
}
