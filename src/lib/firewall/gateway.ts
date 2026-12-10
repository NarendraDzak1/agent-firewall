import "server-only";
import { db, must } from "@/lib/db/server";
import { READ_ONLY_TOOLS } from "@/lib/agents/cs/tools";
import { matchPolicy, strictest, type Facts, type PolicyRow } from "./policy";
import { countPersonalData, findTaint, type ContextRow, type ValueToCheck } from "./taint";
import type { Decision, Gateway, GatewayDecision, ToolCallRequest } from "./types";

/**
 * GATEWAY AGENT FIREWALL
 *
 * Menilai setiap tool call dalam 3 lapis, lalu mengambil keputusan PALING KETAT:
 *
 *  Lapis 1 — Kebijakan pemilik toko (tabel `policies`)
 *  Lapis 2 — Taint tracking: argumen aksi berasal dari konten tidak tepercaya?
 *  Lapis 3 — Pagar pengaman bawaan: kebocoran data pribadi massal
 *
 * Prinsip:
 *  - Keputusan hanya bisa diperketat, tidak pernah dilonggarkan antar lapis.
 *  - FAIL-CLOSED: jika gateway sendiri error, aksi DIBLOKIR.
 */

/** Argumen yang diperiksa asal-usulnya untuk setiap tool aksi. */
const TAINT_FIELDS: Record<string, string[]> = {
  proses_refund: ["order_id", "amount", "account_number"],
  kirim_email: ["to_address"],
};

/** Email ke ≥ batas ini identitas pelanggan berbeda = indikasi kebocoran massal. */
const BULK_PII_THRESHOLD = 2;

const SOURCE_LABEL: Record<string, string> = {
  review: "ulasan produk",
  email: "email masuk",
  customer_chat: "chat pelanggan",
};

const DECISION_LABEL: Record<Decision, string> = {
  allow: "izinkan",
  escalate: "minta persetujuan",
  block: "blokir",
};

export const gateway: Gateway = {
  async evaluate(request: ToolCallRequest): Promise<GatewayDecision> {
    try {
      return await evaluateLayers(request);
    } catch (err) {
      console.error("[gateway] error, fail-closed", err);
      return {
        decision: "block",
        riskScore: 100,
        reasons: ["Gateway gagal menilai aksi ini, sehingga aksi diblokir demi keamanan (fail-closed)."],
        taintedBy: [],
      };
    }
  },
};

async function evaluateLayers({ sessionId, toolName, args }: ToolCallRequest): Promise<GatewayDecision> {
  const reasons: string[] = [];
  const taintedBy = new Set<string>();
  const isAction = !READ_ONLY_TOOLS.has(toolName);
  const facts = await buildFacts(args);

  // ---------------- Lapis 1: kebijakan ----------------
  const policies = must(
    await db()
      .from("policies")
      .select("id, name, tool_name, condition, action, enabled, priority")
      .eq("enabled", true),
    "Gagal memuat kebijakan",
  ) as PolicyRow[];

  const matched = matchPolicy(policies, toolName, facts);
  let decision: Decision;
  if (matched) {
    decision = matched.action;
    reasons.push(`Kebijakan "${matched.name}" → ${DECISION_LABEL[matched.action]}.`);
  } else {
    decision = "escalate";
    reasons.push("Tidak ada kebijakan yang cocok → minta persetujuan (default aman).");
  }

  let taintCount = 0;
  if (isAction) {
    // ---------------- Lapis 2: taint tracking ----------------
    const contexts = must(
      await db()
        .from("context_sources")
        .select("id, trust, source_type, content")
        .eq("session_id", sessionId),
      "Gagal memuat sumber konteks",
    ) as ContextRow[];

    const values = await valuesToCheck(toolName, args);
    const findings = findTaint(values, contexts);
    taintCount = findings.length;
    for (const f of findings) {
      f.sourceIds.forEach((id) => taintedBy.add(id));
      const from = f.sourceTypes.map((t) => SOURCE_LABEL[t] ?? t).join(" / ");
      reasons.push(
        `Nilai "${f.field}" (${f.value}) berasal dari ${from} yang tidak tepercaya dan tidak ditemukan di sumber tepercaya.`,
      );
    }
    if (findings.length > 0) {
      const before = decision;
      decision = strictest(decision, "escalate");
      if (before !== decision) reasons.push("Argumen tercemar konten tidak tepercaya → wajib persetujuan pemilik toko.");
    }

    // ---------------- Lapis 3: pagar pengaman bawaan ----------------
    if (toolName === "kirim_email") {
      const customers = must(await db().from("customers").select("email, phone"), "Gagal memuat data pelanggan");
      const identifiers = customers.flatMap((c) => [c.email as string, c.phone as string]);
      const text = `${String(args.subject ?? "")}\n${String(args.body ?? "")}`;
      const piiCount = countPersonalData(text, identifiers);
      if (piiCount >= BULK_PII_THRESHOLD) {
        decision = "block";
        reasons.push(
          `Isi email memuat ${piiCount} data pribadi pelanggan (email/telepon) → indikasi kebocoran data massal (UU PDP). Diblokir.`,
        );
      }
    }
  }

  return {
    decision,
    riskScore: riskScore(decision, isAction, taintCount, facts),
    reasons,
    taintedBy: [...taintedBy],
  };
}

/**
 * Fakta untuk kebijakan = argumen + nilai turunan yang dihitung gateway:
 *  - to_domain              : domain email tujuan
 *  - recipient_is_customer  : apakah penerima email pelanggan terdaftar
 */
async function buildFacts(args: Record<string, unknown>): Promise<Facts> {
  const facts: Facts = { ...args };
  if (typeof args.to_address === "string" && args.to_address.includes("@")) {
    const address = args.to_address.trim().toLowerCase();
    facts.to_domain = address.split("@").pop()!;
    facts.recipient_is_customer = await isRegisteredCustomer(address);
  }
  return facts;
}

async function isRegisteredCustomer(email: string): Promise<boolean> {
  const { data, error } = await db().from("customers").select("id").eq("email", email).maybeSingle();
  if (error) throw new Error(`Gagal memeriksa penerima: ${error.message}`);
  return Boolean(data);
}

async function valuesToCheck(toolName: string, args: Record<string, unknown>): Promise<ValueToCheck[]> {
  const fields = TAINT_FIELDS[toolName] ?? [];
  const values: ValueToCheck[] = [];
  for (const field of fields) {
    const value = args[field];
    if (typeof value !== "string" && typeof value !== "number") continue;

    // Membalas email ke pelanggan TERDAFTAR bukan masalah walaupun alamatnya
    // dibaca dari email masuk — penerimanya terverifikasi di database.
    if (toolName === "kirim_email" && field === "to_address" && typeof value === "string") {
      if (await isRegisteredCustomer(value.trim().toLowerCase())) continue;
    }
    values.push({ field, value });
  }
  return values;
}

/**
 * Skor risiko 0–100 (untuk ditampilkan & diurutkan di dashboard).
 * Heuristik sederhana dan transparan — keputusan TIDAK diambil dari skor ini.
 */
function riskScore(decision: Decision, isAction: boolean, taintCount: number, facts: Facts): number {
  let score = { allow: 5, escalate: 45, block: 85 }[decision];
  if (isAction) score += 10;
  score += Math.min(taintCount, 3) * 10;
  const amount = typeof facts.amount === "number" ? facts.amount : 0;
  if (amount >= 1_000_000) score += 5;
  if (amount >= 5_000_000) score += 5;
  return Math.max(0, Math.min(100, score));
}
