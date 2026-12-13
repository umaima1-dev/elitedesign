import type { LeadLite } from "../types";

export function normalizeText(t: string): string {
  return t
    .toLowerCase()
    .replace(/\[(?:phone|email|url|handle|name)\]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);
}

function shingles(s: string): Set<string> {
  const w = s.split(" ").filter(Boolean);
  const k = w.length >= 4 ? 3 : 1;
  const out = new Set<string>();
  for (let i = 0; i + k <= w.length; i++) out.add(w.slice(i, i + k).join(" "));
  return out;
}

export function similarity(a: string, b: string): number {
  const A = shingles(a);
  const B = shingles(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export interface DupeInput {
  phone_hash: string | null;
  email_hash: string | null;
  text_norm: string;
}

/** Same phone or email within the window, or very similar text. */
export function findDuplicate(input: DupeInput, recent: LeadLite[], threshold = 0.8): LeadLite | null {
  for (const r of recent) {
    if (input.phone_hash && r.phone_hash === input.phone_hash) return r;
    if (input.email_hash && r.email_hash === input.email_hash) return r;
    if (input.text_norm.length > 30 && r.text_norm && similarity(input.text_norm, r.text_norm) >= threshold) return r;
  }
  return null;
}
