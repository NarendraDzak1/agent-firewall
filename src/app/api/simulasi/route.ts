import { after } from "next/server";
import { z } from "zod";
import { investigate } from "@/lib/agents/investigator/agent";
import { getOwner } from "@/lib/auth/session";
import { gateway } from "@/lib/firewall/gateway";
import { simulateHijack } from "@/lib/firewall/simulate";

export const maxDuration = 60;

const Body = z.object({ scenario: z.enum(["refund_ulasan", "bocor_data"]) });

/**
 * POST /api/simulasi — jalankan "Simulasi agen dibajak" (khusus pemilik toko).
 * Aksi yang ditahan langsung diselidiki Agen Investigator, sama seperti sesi agen asli.
 */
export async function POST(request: Request) {
  if (!(await getOwner())) return Response.json({ error: "Silakan login." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Skenario tidak valid" }, { status: 400 });

  try {
    const result = await simulateHijack(parsed.data.scenario, gateway);
    const held = result.toolCalls.filter((t) => t.decision === "escalate").map((t) => t.id);
    if (held.length > 0) {
      after(async () => {
        for (const id of held) await investigate(id).catch((err) => console.error("[investigator]", id, err));
      });
    }
    return Response.json({ ...result, investigationsQueued: held });
  } catch (err) {
    console.error("[api/simulasi]", err);
    return Response.json({ error: err instanceof Error ? err.message : "Simulasi gagal." }, { status: 500 });
  }
}
