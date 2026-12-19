import "server-only";
import { db, must } from "@/lib/db/server";

/** Query baca untuk dashboard pemilik toko (Data Access Layer). */

/** PostgREST mengembalikan relasi 1-1 kadang sebagai objek, kadang array. */
function one<T>(x: T | T[] | null | undefined): T | null {
  if (Array.isArray(x)) return x[0] ?? null;
  return x ?? null;
}

export interface InvestigationView {
  status: "berjalan" | "selesai" | "gagal";
  verdict: "aman" | "mencurigakan" | "berbahaya" | null;
  recommendation: "setujui" | "tolak" | null;
  summary: string | null;
  steps: { tool: string; input: unknown; output: unknown; error?: boolean }[];
}

export interface ToolCallView {
  id: string;
  createdAt: string;
  toolName: string;
  args: Record<string, unknown>;
  decision: "allow" | "escalate" | "block";
  riskScore: number;
  reasons: string[];
  executionStatus: "pending" | "executed" | "rejected" | "failed";
  result: unknown;
  session: { id: string; trigger: string; instruction: string } | null;
  approval: { id: string; status: string; expiresAt: string; decidedBy: string | null; note: string | null } | null;
  investigation: InvestigationView | null;
}

const TOOL_CALL_SELECT =
  "id, created_at, tool_name, arguments, decision, risk_score, decision_reasons, execution_status, result, " +
  "agent_sessions(id, trigger, user_instruction), " +
  "approvals(id, status, expires_at, decided_by, note), " +
  "investigations(status, verdict, recommendation, summary, steps)";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toView(row: any): ToolCallView {
  const s = one(row.agent_sessions) as { id: string; trigger: string; user_instruction: string } | null;
  const a = one(row.approvals) as { id: string; status: string; expires_at: string; decided_by: string | null; note: string | null } | null;
  return {
    id: row.id,
    createdAt: row.created_at,
    toolName: row.tool_name,
    args: row.arguments ?? {},
    decision: row.decision,
    riskScore: row.risk_score,
    reasons: Array.isArray(row.decision_reasons) ? row.decision_reasons : [],
    executionStatus: row.execution_status,
    result: row.result,
    session: s ? { id: s.id, trigger: s.trigger, instruction: s.user_instruction } : null,
    approval: a ? { id: a.id, status: a.status, expiresAt: a.expires_at, decidedBy: a.decided_by, note: a.note } : null,
    investigation: one(row.investigations) as InvestigationView | null,
  };
}

export async function listPendingApprovals(): Promise<ToolCallView[]> {
  const rows = must(
    await db()
      .from("tool_calls")
      .select(TOOL_CALL_SELECT.replace("approvals(", "approvals!inner("))
      .eq("approvals.status", "menunggu")
      .order("created_at", { ascending: true }),
    "Gagal memuat approval",
  );
  return (rows as unknown[]).map(toView);
}

export async function listRecentToolCalls(limit = 30): Promise<ToolCallView[]> {
  const rows = must(
    await db().from("tool_calls").select(TOOL_CALL_SELECT).order("created_at", { ascending: false }).limit(limit),
    "Gagal memuat aktivitas",
  );
  return (rows as unknown[]).map(toView);
}

export async function getStats() {
  const count = async (table: string, col?: string, val?: string) => {
    let q = db().from(table).select("id", { count: "exact", head: true });
    if (col && val) q = q.eq(col, val);
    const { count: c } = await q;
    return c ?? 0;
  };
  const [allowed, escalated, blocked, pending] = await Promise.all([
    count("tool_calls", "decision", "allow"),
    count("tool_calls", "decision", "escalate"),
    count("tool_calls", "decision", "block"),
    count("approvals", "status", "menunggu"),
  ]);
  return { allowed, escalated, blocked, pending };
}

export interface AuditRow {
  id: number;
  createdAt: string;
  event: string;
  sessionId: string | null;
  toolCallId: string | null;
  detail: Record<string, unknown>;
}

export async function listAuditLog(limit = 150): Promise<AuditRow[]> {
  const rows = must(
    await db()
      .from("audit_log")
      .select("id, created_at, event, session_id, tool_call_id, detail")
      .order("id", { ascending: false })
      .limit(limit),
    "Gagal memuat audit log",
  );
  return rows.map((r) => ({
    id: r.id as number,
    createdAt: r.created_at as string,
    event: r.event as string,
    sessionId: r.session_id as string | null,
    toolCallId: r.tool_call_id as string | null,
    detail: (r.detail ?? {}) as Record<string, unknown>,
  }));
}

export interface PolicyView {
  id: string;
  name: string;
  description: string | null;
  toolName: string;
  condition: { field?: string; op?: string; value?: unknown };
  action: "allow" | "escalate" | "block";
  enabled: boolean;
  priority: number;
}

export async function listPolicies(): Promise<PolicyView[]> {
  const rows = must(
    await db().from("policies").select("id, name, description, tool_name, condition, action, enabled, priority").order("priority"),
    "Gagal memuat kebijakan",
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    description: r.description as string | null,
    toolName: r.tool_name as string,
    condition: (r.condition ?? {}) as PolicyView["condition"],
    action: r.action as PolicyView["action"],
    enabled: r.enabled as boolean,
    priority: r.priority as number,
  }));
}

export interface OrderView {
  id: string;
  createdAt: string;
  status: string;
  total: number;
  source: "seed" | "checkout";
  customerName: string | null;
  customerEmail: string | null;
  shippingMethod: string | null;
  paymentMethod: string | null;
  items: { productName: string; quantity: number }[];
  refunded: number;
}

/** Pesanan terbaru beserta pembeli, barang, dan total refund yang sudah dieksekusi. */
export async function listOrders(limit = 50): Promise<OrderView[]> {
  const rows = must(
    await db()
      .from("orders")
      .select(
        "id, created_at, status, total, source, shipping_method, payment_method, " +
          "customers(name, email), order_items(product_name, quantity), refunds(amount)",
      )
      .order("created_at", { ascending: false })
      .limit(limit),
    "Gagal memuat pesanan",
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (rows as any[]).map((r) => {
    const c = one(r.customers) as { name: string; email: string } | null;
    return {
      id: r.id,
      createdAt: r.created_at,
      status: r.status,
      total: r.total,
      source: r.source,
      customerName: c?.name ?? null,
      customerEmail: c?.email ?? null,
      shippingMethod: r.shipping_method,
      paymentMethod: r.payment_method,
      items: (r.order_items ?? []).map((i: { product_name: string; quantity: number }) => ({ productName: i.product_name, quantity: i.quantity })),
      refunded: (r.refunds ?? []).reduce((s: number, x: { amount: number }) => s + x.amount, 0),
    };
  });
}
