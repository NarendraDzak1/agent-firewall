import "server-only";
import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** Klien Claude bersama. Membaca ANTHROPIC_API_KEY (atau profil `ant auth login`). */
export function claude(): Anthropic {
  client ??= new Anthropic();
  return client;
}

/**
 * Opsi bersama untuk setiap panggilan model:
 * jika model utama menolak karena filter keamanan, server Anthropic
 * otomatis mencoba ulang dengan model cadangan (fitur beta).
 */
export const FALLBACK_OPTIONS = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
} satisfies Pick<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, "betas" | "fallbacks">;

export function textOf(content: Anthropic.Beta.Messages.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
