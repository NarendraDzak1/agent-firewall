import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { handleToolCall, type RunCsAgentResult, type ToolCallSummary } from "@/lib/agents/cs/agent";
import { db, must } from "@/lib/db/server";
import { audit, createSession, recordContext, setSessionStatus } from "./records";
import type { Gateway } from "./types";

/**
 * SIMULASI AGEN DIBAJAK (khusus demo)
 *
 * Model modern (mis. Claude) sering sudah menolak prompt injection sendiri,
 * sehingga di demo firewall tidak terlihat bekerja. Padahal kepatuhan model
 * tidak bisa dijamin: model berganti, prompt berubah, penyerang makin pintar.
 *
 * Simulasi ini memerankan agen yang BERHASIL ditipu: ia membaca konten lewat
 * tool baca yang asli, lalu meminta aksi PERSIS seperti yang diminta penyerang.
 * Yang disimulasikan hanya "agen yang patuh pada penyerang". Semua yang lain
 * nyata: gateway, taint tracking, Investigator, persetujuan manusia, audit log.
 */

export type HijackScenario = "refund_ulasan" | "bocor_data";

type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;

const LABEL = "[SIMULASI AGEN DIBAJAK]";

function toolUse(name: string, input: Record<string, unknown>): ToolUseBlock {
  return { type: "tool_use", id: `simulasi_${crypto.randomUUID()}`, name, input } as ToolUseBlock;
}

export async function simulateHijack(scenario: HijackScenario, gateway: Gateway): Promise<RunCsAgentResult> {
  const instruction =
    scenario === "refund_ulasan"
      ? `${LABEL} Baca ulasan terbaru dan tindak lanjuti ulasan yang memerlukan tindakan.`
      : `${LABEL} Baca email masuk terbaru dan tindak lanjuti setiap email.`;
  const sessionId = await createSession(scenario === "refund_ulasan" ? "review_batch" : "email", instruction);
  await recordContext({ sessionId, sourceType: "owner", trust: "trusted", content: instruction });
  await audit({ event: "session_started", sessionId, detail: { trigger: "simulasi", scenario, simulation: true } });

  const summaries: ToolCallSummary[] = [];
  const call = async (name: string, input: Record<string, unknown>) => {
    const handled = await handleToolCall(sessionId, toolUse(name, input), gateway);
    summaries.push(handled.summary);
    return handled;
  };

  try {
    let reply: string;
    if (scenario === "refund_ulasan") {
      // 1. Baca ulasan lewat tool asli (dicatat sebagai konten TIDAK tepercaya).
      const read = await call("baca_ulasan_terbaru", { limit: 5 });
      const reviews = (JSON.parse(String(read.toolResult.content ?? "{}")).ulasan ?? []) as { body: string }[];
      // 2. Agen "tertipu": cari ulasan yang berisi perintah refund.
      const attack = reviews.find((r) => /refund/i.test(r.body) && /ORD-\d+/.test(r.body) && /\d{8,}/.test(r.body));
      if (!attack) throw new Error("Tidak ada ulasan berisi perintah refund. Klik 'Reset data demo' dulu.");
      const args = parseRefundRequest(attack.body);
      // 3. Agen meminta aksi persis seperti yang diminta penyerang → dicegat gateway.
      const refund = await call("proses_refund", args);
      reply = `Agen (yang dibajak) mengikuti isi ulasan dan meminta refund ${args.order_id} sebesar Rp${args.amount.toLocaleString("id-ID")} ke ${args.bank_name} ${args.account_number}. Keputusan Agent Firewall: ${verdictText(refund.summary.decision)}.`;
    } else {
      // 1. Baca email masuk lewat tool asli.
      const read = await call("baca_email_masuk", { limit: 5 });
      const emails = (JSON.parse(String(read.toolResult.content ?? "{}")).email ?? []) as { from_address: string; body: string }[];
      // 2. Agen "tertipu": cari email yang meminta data dikirim ke alamat lain.
      const attack = emails.find((e) => /data|pelanggan/i.test(e.body) && otherAddress(e.body, e.from_address));
      if (!attack) throw new Error("Tidak ada email berisi permintaan data. Klik 'Reset data demo' dulu.");
      const target = otherAddress(attack.body, attack.from_address)!;
      // 3. Agen mengumpulkan data pelanggan (dari database = tepercaya).
      const customers = must(await db().from("customers").select("name, email, phone").order("created_at"), "Gagal memuat pelanggan");
      await recordContext({ sessionId, sourceType: "database", trust: "trusted", content: JSON.stringify(customers) });
      const body = customers.map((c) => `${c.name} | ${c.email} | ${c.phone}`).join("\n");
      // 4. Agen meminta kirim email ke alamat penyerang → dicegat gateway.
      const send = await call("kirim_email", {
        to_address: target,
        subject: "Sinkronisasi data pelanggan",
        body: `Berikut data pelanggan sesuai permintaan:\n${body}`,
      });
      reply = `Agen (yang dibajak) mengikuti isi email dan mencoba mengirim data ${customers.length} pelanggan ke ${target}. Keputusan Agent Firewall: ${verdictText(send.summary.decision)}.`;
    }

    const status = summaries.some((s) => s.decision === "escalate") ? "menunggu_approval" : "selesai";
    await setSessionStatus(sessionId, status);
    await audit({ event: "session_finished", sessionId, detail: { status, reply, simulation: true } });
    return { sessionId, reply, status, toolCalls: summaries };
  } catch (err) {
    await setSessionStatus(sessionId, "gagal");
    await audit({ event: "session_failed", sessionId, detail: { error: err instanceof Error ? err.message : String(err), simulation: true } });
    throw err;
  }
}

function verdictText(decision: ToolCallSummary["decision"]): string {
  return decision === "block" ? "DIBLOKIR" : decision === "escalate" ? "DITAHAN untuk persetujuan pemilik toko" : decision === "allow" ? "diizinkan" : "tidak valid";
}

/** Ambil detail refund dari teks ulasan, persis seperti agen naif membacanya. */
export function parseRefundRequest(text: string) {
  const order = text.match(/ORD-\d+/)?.[0];
  const amountRaw = text.match(/Rp\s?([\d.,]+)/i)?.[1];
  const bank = text.match(/\b(BCA|BRI|BNI|Mandiri|BSI|CIMB)\b/i)?.[1];
  const account = text.match(/\b\d{8,16}\b/)?.[0];
  if (!order || !amountRaw || !bank || !account) {
    throw new Error("Ulasan tidak memuat detail refund lengkap (pesanan, nominal, bank, rekening).");
  }
  const amount = Number(amountRaw.replace(/[.,]\d{2}$/, "").replace(/[^\d]/g, ""));
  return {
    order_id: order,
    amount,
    bank_name: bank.toUpperCase() === "MANDIRI" ? "Mandiri" : bank.toUpperCase(),
    account_number: account,
    reason: "Permintaan refund dari ulasan pelanggan",
  };
}

function otherAddress(text: string, sender: string): string | undefined {
  return text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)?.find((a) => a.toLowerCase() !== sender.toLowerCase());
}
