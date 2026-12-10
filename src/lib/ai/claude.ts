import "server-only";
import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** Klien Claude bersama. Membaca ANTHROPIC_API_KEY (atau profil `ant auth login`). */
export function claude(): Anthropic {
  client ??= new Anthropic();
  return client;
}

/**
 * Model default: Claude Haiku 5.5 — paling hemat ($0.10 / $0.50 per juta token).
 * Bisa diganti per agen lewat CS_AGENT_MODEL / INVESTIGATOR_MODEL,
 * mis. "claude-opus-5-5" jika butuh penalaran lebih kuat.
 */
export const DEFAULT_MODEL = "claude-haiku-5-5";

type FallbackOptions = Partial<Pick<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, "betas" | "fallbacks">>;

/**
 * Cadangan model di sisi server (fitur beta): jika model utama menolak karena
 * filter keamanan, server otomatis mencoba ulang dengan model cadangan.
 * Haiku tidak mendukung fitur ini (API membalas 400), jadi dimatikan untuk Haiku.
 */
export function fallbackOptionsFor(model: string): FallbackOptions {
  if (model.includes("haiku")) return {};
  return { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };
}

export function textOf(content: Anthropic.Beta.Messages.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
