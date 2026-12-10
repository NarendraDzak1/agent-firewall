import { investigate } from "@/lib/agents/investigator/agent";
import { getOwner } from "@/lib/auth/session";

export const maxDuration = 60;

/**
 * POST /api/investigations/{toolCallId} — jalankan (ulang) investigasi
 * untuk satu tool call yang ditahan. Dipakai tombol "Investigasi ulang"
 * di dashboard. Khusus pemilik toko yang sudah login.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/investigations/[toolCallId]">) {
  if (!(await getOwner())) {
    return Response.json({ error: "Silakan login." }, { status: 401 });
  }
  const { toolCallId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(toolCallId)) {
    return Response.json({ error: "toolCallId tidak valid" }, { status: 400 });
  }
  try {
    return Response.json(await investigate(toolCallId));
  } catch (err) {
    console.error("[api/investigations]", err);
    return Response.json({ error: err instanceof Error ? err.message : "Investigasi gagal." }, { status: 500 });
  }
}
