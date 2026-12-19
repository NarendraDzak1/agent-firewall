"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/session";
import { db, must } from "@/lib/db/server";
import { decideApproval } from "@/lib/firewall/approvals";
import { audit } from "@/lib/firewall/records";

/**
 * Server action dashboard. Setiap action memeriksa login SENDIRI,
 * karena server action bisa dipanggil langsung lewat POST, bukan hanya dari UI.
 */

export interface ActionState {
  ok?: boolean;
  message?: string;
}

const Decide = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["setujui", "tolak"]),
  note: z.string().max(500).optional(),
});

export async function decide(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  const parsed = Decide.safeParse({
    approvalId: formData.get("approvalId"),
    decision: formData.get("decision"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) return { ok: false, message: "Data keputusan tidak valid." };

  const result = await decideApproval({
    approvalId: parsed.data.approvalId,
    approve: parsed.data.decision === "setujui",
    decidedBy: owner.email,
    note: parsed.data.note,
  });
  refresh();
  return result;
}

export async function resetDemo(): Promise<ActionState> {
  const owner = await requireOwner();
  const { error } = await db().rpc("reset_demo_store");
  if (error) return { ok: false, message: `Reset gagal: ${error.message}` };
  await audit({ event: "demo_reset", detail: { by: owner.email } });
  refresh();
  return { ok: true, message: "Data demo dikembalikan ke kondisi awal." };
}

const PolicyUpdate = z.object({
  id: z.string().uuid(),
  enabled: z.boolean(),
  value: z.number().int().min(0).max(1_000_000_000).optional(),
});

export async function updatePolicy(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  const rawValue = formData.get("value");
  const parsed = PolicyUpdate.safeParse({
    id: formData.get("id"),
    enabled: formData.get("enabled") === "on",
    value: rawValue === null || rawValue === "" ? undefined : Number(String(rawValue).replace(/[^0-9]/g, "")),
  });
  if (!parsed.success) return { ok: false, message: "Nilai tidak valid." };

  const current = must(
    await db().from("policies").select("name, condition, enabled").eq("id", parsed.data.id).single(),
    "Kebijakan tidak ditemukan",
  );
  const condition = { ...(current.condition as Record<string, unknown>) };
  // Hanya ambang angka yang boleh diubah dari UI; struktur aturan tetap.
  if (parsed.data.value !== undefined && typeof condition.value === "number") condition.value = parsed.data.value;

  must(
    await db()
      .from("policies")
      .update({ enabled: parsed.data.enabled, condition, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.id),
    "Gagal menyimpan kebijakan",
  );
  await audit({
    event: "policy_updated",
    detail: {
      by: owner.email,
      policy: current.name,
      before: { enabled: current.enabled, condition: current.condition },
      after: { enabled: parsed.data.enabled, condition },
    },
  });
  refresh();
  return { ok: true, message: `Kebijakan "${current.name}" disimpan.` };
}

/**
 * Pemilik memperbarui status pengiriman pesanan: dibayar → dikirim → selesai.
 * Hanya maju satu langkah; pesanan yang dibatalkan atau sudah direfund tidak bisa diubah.
 * Pemeriksaan "status lama" ikut di query update, jadi dua klik bersamaan tidak bisa
 * melompati langkah.
 */
const NEXT_STATUS = { dibayar: "dikirim", dikirim: "selesai" } as const;

const AdvanceOrder = z.object({
  orderId: z.string().regex(/^ORD-[0-9]{1,10}$/),
  from: z.enum(["dibayar", "dikirim"]),
});

export async function advanceOrderStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  const parsed = AdvanceOrder.safeParse({ orderId: formData.get("orderId"), from: formData.get("from") });
  if (!parsed.success) return { ok: false, message: "Data pesanan tidak valid." };

  const { orderId, from } = parsed.data;
  const to = NEXT_STATUS[from];
  const { data, error } = await db().from("orders").update({ status: to }).eq("id", orderId).eq("status", from).select("id");
  if (error) return { ok: false, message: `Gagal memperbarui: ${error.message}` };
  if (!data || data.length === 0) return { ok: false, message: "Status pesanan sudah berubah. Muat ulang halaman." };

  await audit({ event: "order_status_changed", detail: { by: owner.email, order_id: orderId, from, to } });
  refresh();
  return { ok: true };
}
