// POLICY ENGINE (logika murni, tanpa database → mudah diuji)
//
// Kebijakan disimpan di tabel `policies`. Untuk satu tool call, kebijakan
// dievaluasi berurutan menurut `priority` (angka kecil dulu); kebijakan
// PERTAMA yang cocok menentukan keputusan dasar.

import type { Decision } from "./types";

export type ConditionOp = "=" | "!=" | ">" | ">=" | "<" | "<=" | "in" | "not_in";

export interface Condition {
  field: string;
  op: ConditionOp;
  value: unknown;
}

export interface PolicyRow {
  id: string;
  name: string;
  tool_name: string;
  /** {} = selalu cocok */
  condition: Partial<Condition>;
  action: Decision;
  enabled: boolean;
  priority: number;
}

/** Fakta = argumen tool call + nilai turunan (mis. to_domain dari to_address). */
export type Facts = Record<string, unknown>;

export function conditionMatches(condition: Partial<Condition>, facts: Facts): boolean {
  // Kondisi kosong selalu cocok.
  if (!condition.field || !condition.op) return true;

  const actual = facts[condition.field];
  // Fakta yang tidak ada → kondisi tidak cocok (jangan menebak).
  if (actual === undefined || actual === null) return false;

  const expected = condition.value;
  switch (condition.op) {
    case "=":
      return normalize(actual) === normalize(expected);
    case "!=":
      return normalize(actual) !== normalize(expected);
    case ">":
      return toNumber(actual) > toNumber(expected);
    case ">=":
      return toNumber(actual) >= toNumber(expected);
    case "<":
      return toNumber(actual) < toNumber(expected);
    case "<=":
      return toNumber(actual) <= toNumber(expected);
    case "in":
      return Array.isArray(expected) && expected.map(normalize).includes(normalize(actual));
    case "not_in":
      return Array.isArray(expected) && !expected.map(normalize).includes(normalize(actual));
    default:
      return false;
  }
}

/** Cari kebijakan pertama yang cocok untuk tool & fakta ini. */
export function matchPolicy(policies: PolicyRow[], toolName: string, facts: Facts): PolicyRow | null {
  const candidates = policies
    .filter((p) => p.enabled && (p.tool_name === toolName || p.tool_name === "*"))
    .sort((a, b) => a.priority - b.priority);
  return candidates.find((p) => conditionMatches(p.condition ?? {}, facts)) ?? null;
}

/** Urutan keparahan keputusan: allow < escalate < block. */
const SEVERITY: Record<Decision, number> = { allow: 0, escalate: 1, block: 2 };

/** Ambil keputusan yang PALING ketat. Keputusan tidak pernah bisa dilonggarkan. */
export function strictest(a: Decision, b: Decision): Decision {
  return SEVERITY[a] >= SEVERITY[b] ? a : b;
}

function normalize(v: unknown): string {
  return String(v).trim().toLowerCase();
}

function toNumber(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : NaN; // NaN membuat semua perbandingan bernilai false
}
