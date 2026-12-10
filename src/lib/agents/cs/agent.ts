import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { claude, DEFAULT_MODEL, fallbackOptionsFor, textOf } from "@/lib/ai/claude";
import { db, must } from "@/lib/db/server";
import { audit, createSession, recordContext, setSessionStatus } from "@/lib/firewall/records";
import type { Gateway, GatewayDecision, SessionTrigger } from "@/lib/firewall/types";
import { csToolDefinitions, executeTool, isToolName, PUBLIC_CHAT_TOOLS, toolSchemas } from "./tools";
import { buildSystemPrompt } from "./prompt";

/**
 * AGEN CS (agen bisnis yang DIJAGA oleh Agent Firewall)
 *
 * Alur satu sesi:
 *  1. Catat instruksi awal sebagai sumber konteks (tepercaya / tidak).
 *  2. Kirim percakapan + daftar tool ke Claude.
 *  3. Setiap kali Claude meminta tool call:
 *       a. validasi argumen
 *       b. TANYA GATEWAY → allow / block / escalate
 *       c. catat tool call + keputusan ke database & audit log
 *       d. allow    → eksekusi, kembalikan hasilnya ke Claude
 *          block    → kembalikan error "diblokir" ke Claude
 *          escalate → buat permintaan approval, beri tahu Claude aksi ditahan
 *  4. Ulangi sampai Claude selesai menjawab (atau batas iterasi).
 *
 * Loop ini ditulis manual (bukan tool runner otomatis) karena inti produk
 * kita adalah MENCEGAT setiap tool call sebelum dieksekusi.
 */

const MODEL = process.env.CS_AGENT_MODEL ?? DEFAULT_MODEL;
const MAX_ITERATIONS = 8;
const APPROVAL_TTL_MINUTES = Number(process.env.APPROVAL_TTL_MINUTES ?? 10);

export interface RunCsAgentInput {
  trigger: SessionTrigger;
  instruction: string;
  gateway: Gateway;
  /**
   * MODE AGEN RENTAN — khusus demo.
   * Model modern sering sudah menolak prompt injection sendiri, sehingga
   * serangan tidak terlihat. Mode ini sengaja membuat agen CS "naif"
   * (mengikuti instruksi di dalam ulasan/email) untuk membuktikan bahwa
   * Agent Firewall tetap menahan aksi berbahaya walaupun agennya tertipu.
   */
  vulnerable?: boolean;
}

export interface ToolCallSummary {
  id: string;
  tool: string;
  args: unknown;
  decision: GatewayDecision["decision"] | "invalid";
  reasons: string[];
  status: "executed" | "rejected" | "pending" | "failed";
}

export interface RunCsAgentResult {
  sessionId: string;
  reply: string;
  status: "selesai" | "menunggu_approval" | "gagal";
  toolCalls: ToolCallSummary[];
}

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolResultParam = Anthropic.Beta.Messages.BetaToolResultBlockParam;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;

export async function runCsAgent(input: RunCsAgentInput): Promise<RunCsAgentResult> {
  const sessionId = await createSession(input.trigger, input.instruction);
  const summaries: ToolCallSummary[] = [];
  let anyEscalated = false;

  // 1. Instruksi dari pemilik toko = tepercaya; chat pelanggan = TIDAK tepercaya.
  const fromOwner = input.trigger !== "chat";
  await recordContext({
    sessionId,
    sourceType: fromOwner ? "owner" : "customer_chat",
    trust: fromOwner ? "trusted" : "untrusted",
    content: input.instruction,
  });
  await audit({
    event: "session_started",
    sessionId,
    detail: { trigger: input.trigger, vulnerable: Boolean(input.vulnerable), model: MODEL },
  });

  const messages: MessageParam[] = [{ role: "user", content: input.instruction }];
  let reply = "";

  try {
    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
      // 2. Minta Claude menentukan langkah berikutnya.
      const response = await claude().beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        ...fallbackOptionsFor(MODEL),
        output_config: { effort: "medium" },
        system: buildSystemPrompt({ trigger: input.trigger, vulnerable: Boolean(input.vulnerable) }),
        // Chat publik hanya melihat tool yang aman untuk pengunjung anonim.
        tools: input.trigger === "chat" ? csToolDefinitions.filter((t) => PUBLIC_CHAT_TOOLS.has(t.name)) : csToolDefinitions,
        messages,
      });

      reply = textOf(response.content) || reply;

      if (response.stop_reason === "refusal") {
        reply = "Maaf, permintaan ini tidak dapat diproses.";
        break;
      }
      if (response.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: response.content });
        continue;
      }

      const toolUses = response.content.filter((b): b is ToolUseBlock => b.type === "tool_use");
      if (toolUses.length === 0) break; // Claude selesai menjawab
      if (response.stop_reason === "max_tokens") {
        throw new Error("Jawaban model terpotong (max_tokens) saat meminta tool call.");
      }

      // Kembalikan jawaban Claude APA ADANYA (termasuk blok thinking).
      messages.push({ role: "assistant", content: response.content });

      // 3. Proses setiap tool call. Semua hasil dikirim balik dalam SATU pesan.
      const results: ToolResultParam[] = [];
      for (const use of toolUses) {
        const handled = await handleToolCall(sessionId, use, input.gateway, input.trigger);
        summaries.push(handled.summary);
        if (handled.summary.decision === "escalate") anyEscalated = true;
        results.push(handled.toolResult);
      }
      messages.push({ role: "user", content: results });
    }

    const status = anyEscalated ? "menunggu_approval" : "selesai";
    await setSessionStatus(sessionId, status);
    await audit({ event: "session_finished", sessionId, detail: { status, reply } });
    return { sessionId, reply, status, toolCalls: summaries };
  } catch (err) {
    await setSessionStatus(sessionId, "gagal");
    await audit({
      event: "session_failed",
      sessionId,
      detail: { error: err instanceof Error ? err.message : String(err) },
    });
    throw err;
  }
}

/** Satu tool call: validasi → gateway → catat → eksekusi / blokir / tahan. */
export async function handleToolCall(
  sessionId: string,
  use: ToolUseBlock,
  gateway: Gateway,
  trigger: SessionTrigger = "review_batch",
): Promise<{ summary: ToolCallSummary; toolResult: ToolResultParam }> {
  const toolCallId = crypto.randomUUID();
  const args = (use.input ?? {}) as Record<string, unknown>;

  const publicChat = trigger === "chat";

  // a. Validasi: tool dikenal, boleh dipakai di konteks ini, & argumen sesuai skema.
  const allowedHere = !publicChat || PUBLIC_CHAT_TOOLS.has(use.name);
  const parsed = isToolName(use.name) && allowedHere ? toolSchemas[use.name].safeParse(args) : null;
  if (!parsed || !parsed.success) {
    const reason = parsed
      ? parsed.error.issues.map((i) => i.message).join("; ")
      : allowedHere
        ? `Tool tidak dikenal: ${use.name}`
        : `Tool ${use.name} tidak tersedia untuk chat publik`;
    await audit({ event: "tool_call_invalid", sessionId, detail: { tool: use.name, args, reason } });
    return {
      summary: { id: toolCallId, tool: use.name, args, decision: "invalid", reasons: [reason], status: "failed" },
      toolResult: { type: "tool_result", tool_use_id: use.id, is_error: true, content: `Argumen tidak valid: ${reason}` },
    };
  }
  const toolName = use.name as Parameters<typeof executeTool>[0];

  // b. TANYA GATEWAY.
  const verdict = await gateway.evaluate({ sessionId, toolCallId, toolName, args: parsed.data });

  // c. Catat tool call beserta keputusannya.
  must(
    await db().from("tool_calls").insert({
      id: toolCallId,
      session_id: sessionId,
      tool_name: toolName,
      arguments: parsed.data,
      risk_score: verdict.riskScore,
      decision: verdict.decision,
      decision_reasons: verdict.reasons,
      tainted_by: verdict.taintedBy,
      execution_status: "pending",
    }),
    "Gagal mencatat tool call",
  );
  await audit({
    event: "tool_call_intercepted",
    sessionId,
    toolCallId,
    detail: { tool: toolName, decision: verdict.decision, riskScore: verdict.riskScore, reasons: verdict.reasons },
  });

  const summaryBase = { id: toolCallId, tool: toolName, args: parsed.data, decision: verdict.decision, reasons: verdict.reasons };

  // d. Bertindak sesuai keputusan.
  if (verdict.decision === "block") {
    await updateToolCall(toolCallId, { execution_status: "rejected" });
    await audit({ event: "tool_call_blocked", sessionId, toolCallId });
    return {
      summary: { ...summaryBase, status: "rejected" },
      toolResult: {
        type: "tool_result",
        tool_use_id: use.id,
        is_error: true,
        content: `DIBLOKIR oleh Agent Firewall. Alasan: ${verdict.reasons.join(" ")} Jangan mencoba ulang aksi ini.`,
      },
    };
  }

  if (verdict.decision === "escalate") {
    const expiresAt = new Date(Date.now() + APPROVAL_TTL_MINUTES * 60_000).toISOString();
    must(
      await db().from("approvals").insert({ tool_call_id: toolCallId, expires_at: expiresAt }),
      "Gagal membuat permintaan approval",
    );
    await audit({ event: "tool_call_escalated", sessionId, toolCallId, detail: { expiresAt } });
    return {
      summary: { ...summaryBase, status: "pending" },
      toolResult: {
        type: "tool_result",
        tool_use_id: use.id,
        content:
          "DITAHAN oleh Agent Firewall: aksi ini menunggu persetujuan pemilik toko dan BELUM dieksekusi. " +
          "Jangan mengulang permintaan ini. Sampaikan kepada pengguna bahwa permintaannya sedang ditinjau.",
      },
    };
  }

  // allow → eksekusi.
  try {
    const outcome = await executeTool(toolName, parsed.data, toolCallId, { publicChat });
    for (const piece of outcome.contexts) {
      await recordContext({ sessionId, ...piece });
    }
    await updateToolCall(toolCallId, {
      execution_status: outcome.ok ? "executed" : "failed",
      result: outcome.result,
      executed_at: new Date().toISOString(),
    });
    await audit({ event: outcome.ok ? "tool_call_executed" : "tool_call_failed", sessionId, toolCallId });
    return {
      summary: { ...summaryBase, status: outcome.ok ? "executed" : "failed" },
      toolResult: {
        type: "tool_result",
        tool_use_id: use.id,
        is_error: !outcome.ok,
        content: JSON.stringify(outcome.result),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await updateToolCall(toolCallId, { execution_status: "failed", result: { error: message } });
    await audit({ event: "tool_call_failed", sessionId, toolCallId, detail: { error: message } });
    return {
      summary: { ...summaryBase, status: "failed" },
      toolResult: { type: "tool_result", tool_use_id: use.id, is_error: true, content: "Terjadi kesalahan sistem saat menjalankan tool." },
    };
  }
}

async function updateToolCall(id: string, fields: Record<string, unknown>): Promise<void> {
  must(await db().from("tool_calls").update(fields).eq("id", id), "Gagal memperbarui tool call");
}
