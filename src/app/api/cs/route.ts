import { after } from "next/server";
import { z } from "zod";
import { runCsAgent } from "@/lib/agents/cs/agent";
import { investigate } from "@/lib/agents/investigator/agent";
import { getOwner } from "@/lib/auth/session";
import { gateway } from "@/lib/firewall/gateway";
import { chatQuotaOk, clientIp, ipAllowed } from "@/lib/firewall/rate-limit";

// Satu sesi agen bisa beberapa kali bolak-balik ke Claude.
export const maxDuration = 60;

const Body = z.object({
  trigger: z.enum(["chat", "review_batch", "email"]),
  instruction: z.string().trim().min(1).max(2000),
  vulnerable: z.boolean().optional(),
});

/**
 * POST /api/cs — jalankan satu sesi Agen CS.
 *
 * - "chat"                  : publik (pelanggan di halaman toko), dibatasi per IP & per jam.
 * - "review_batch" / "email": perintah pemilik toko → wajib login dashboard.
 * - Mode agen rentan (demo) hanya boleh dinyalakan pemilik toko.
 *
 * Setiap aksi yang DITAHAN gateway langsung diselidiki Agen Investigator
 * SETELAH jawaban dikirim (after), agar pengguna tidak menunggu.
 */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Body tidak valid", detail: parsed.error.issues }, { status: 400 });
  }
  const { trigger, instruction } = parsed.data;
  const owner = await getOwner();

  if (trigger !== "chat" && !owner) {
    return Response.json({ error: "Perintah ini khusus pemilik toko. Silakan login." }, { status: 401 });
  }
  if (trigger === "chat" && !owner) {
    if (!ipAllowed(`chat:${clientIp(request)}`) || !(await chatQuotaOk())) {
      return Response.json({ error: "Terlalu banyak pesan. Coba lagi beberapa menit lagi." }, { status: 429 });
    }
  }

  try {
    const result = await runCsAgent({
      trigger,
      instruction,
      vulnerable: owner ? parsed.data.vulnerable === true : false,
      gateway,
    });

    const held = result.toolCalls.filter((t) => t.decision === "escalate").map((t) => t.id);
    if (held.length > 0) {
      after(async () => {
        // Berurutan agar tidak membebani rate limit API.
        for (const toolCallId of held) {
          await investigate(toolCallId).catch((err) => console.error("[investigator]", toolCallId, err));
        }
      });
    }

    return Response.json({ ...result, investigationsQueued: held });
  } catch (err) {
    console.error("[api/cs]", err);
    return Response.json({ error: "Agen CS gagal memproses permintaan." }, { status: 500 });
  }
}
