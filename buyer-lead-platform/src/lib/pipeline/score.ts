import type { LeadStatus, ScoreBreakdown } from "../types";

export interface ScoreInput {
  intent: number; // 0..1
  genuine: number; // 0..1
  hasValidPhone: boolean;
  hasValidEmail: boolean;
  marketCountry: string | null;
  marketCity: string | null;
  propertyType: string | null;
  hasBudget: boolean;
  postedAt: string | null;
  now?: Date;
}

export function freshnessPoints(postedAt: string | null, now: Date): number {
  if (!postedAt) return 3;
  const t = Date.parse(postedAt);
  if (!Number.isFinite(t)) return 3;
  const days = (now.getTime() - t) / 86_400_000;
  if (days <= 3) return 10;
  if (days <= 7) return 8;
  if (days <= 30) return 5;
  if (days <= 90) return 2;
  return 0;
}

/** Scope section 6: intent 35, contact 20, genuineness 20, specificity 15, freshness 10. */
export function scoreLead(i: ScoreInput): { score: number; breakdown: ScoreBreakdown } {
  const now = i.now ?? new Date();
  const intent = Math.round(Math.max(0, Math.min(1, i.intent)) * 35);
  const contact = i.hasValidPhone ? 20 : i.hasValidEmail ? 15 : 0;
  const genuineness = Math.round(Math.max(0, Math.min(1, i.genuine)) * 20);
  const specificity =
    (i.marketCountry ? (i.marketCity ? 5 : 3) : 0) + (i.propertyType ? 5 : 0) + (i.hasBudget ? 5 : 0);
  const freshness = freshnessPoints(i.postedAt, now);
  const breakdown = { intent, contact, genuineness, specificity, freshness };
  return { score: intent + contact + genuineness + specificity + freshness, breakdown };
}

export function statusFor(score: number): LeadStatus {
  if (score >= 70) return "qualified";
  if (score >= 50) return "review";
  return "rejected";
}
