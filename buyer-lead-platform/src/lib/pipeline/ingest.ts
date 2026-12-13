import type { Config } from "../config";
import type { Store } from "../store/types";
import type { Candidate, Classification, LeadLite, LeadStatus, NewLead, Region } from "../types";
import { checkPhone, emailFromText, hashValue, phoneFromText, validEmail } from "./contact";
import { findDuplicate, normalizeText } from "./dedupe";
import { detectPlace, marketAllowed, regionOf } from "./geo";
import type { Classifier } from "./llm";
import { maskPII } from "./mask";
import { classifyByRules, filterPost } from "./rules";
import { scoreLead, statusFor } from "./score";

export interface IngestCtx {
  store: Store;
  cfg: Config;
  classifier: Classifier;
  regions: Region[]; // regions covered by active targets
  now?: Date;
  recent?: LeadLite[]; // lazily loaded, kept up to date during a run
}

export type Outcome =
  | { kind: "inserted"; status: LeadStatus; id: string; reason: string | null }
  | { kind: "dropped"; reason: string };

async function recentFor(ctx: IngestCtx): Promise<LeadLite[]> {
  if (!ctx.recent) {
    const since = new Date((ctx.now ?? new Date()).getTime() - ctx.cfg.dedupeDays * 86_400_000).toISOString();
    ctx.recent = await ctx.store.recentLeads(since);
  }
  return ctx.recent;
}

export async function ingest(c: Candidate, ctx: IngestCtx): Promise<Outcome> {
  const now = ctx.now ?? new Date();
  const text = c.text;

  // 1. cheap rule filter for web posts (renters, sellers, agents, spam)
  if (c.origin === "web") {
    const v = filterPost(text);
    if (v.drop) return { kind: "dropped", reason: v.reason ?? "filtered" };
  }

  // 2. classification: AI sees masked text only
  let cls: Classification;
  if (c.origin === "web") {
    cls = await ctx.classifier.classify(text);
  } else {
    const base = classifyByRules(text);
    cls = { ...base, ...(c.fields as Partial<Classification>), engine: c.origin === "form" ? "form" : "rules" };
    if (c.origin === "form") cls = { ...cls, is_buyer: true, intent: 1, genuine: 0.9 };
  }
  if (cls.spam) return { kind: "dropped", reason: "spam" };
  if (cls.seller_or_agent) return { kind: "dropped", reason: "seller_or_agent" };
  if (!cls.is_buyer) return { kind: "dropped", reason: "not_a_buyer" };

  // 3. contact details come from the buyer's own post or form, read locally
  const place = detectPlace(text);
  const defaultCountry = cls.market_country || place.country;
  const phone = c.phoneRaw ? checkPhone(c.phoneRaw, defaultCountry) : phoneFromText(text, defaultCountry);
  const email = validEmail(c.emailRaw) || emailFromText(text);
  const phoneHash = phone.e164 ? hashValue(phone.e164, ctx.cfg.hashSalt) : null;
  const emailHash = email ? hashValue(email, ctx.cfg.hashSalt) : null;

  const hashes = [phoneHash, emailHash].filter((h): h is string => !!h);
  if (hashes.length && (await ctx.store.isSuppressed(hashes))) return { kind: "dropped", reason: "suppressed" };

  // 4. duplicates (same phone/handle in the window, or near-identical text)
  const textNorm = normalizeText(maskPII(text));
  const dup = findDuplicate({ phone_hash: phoneHash, email_hash: emailHash, text_norm: textNorm }, await recentFor(ctx));
  if (dup) return { kind: "dropped", reason: "duplicate" };

  // 5. market, region and cross-border
  const marketCountry = cls.market_country || place.country;
  const marketCity = cls.market_city || place.city;
  const region = regionOf(marketCountry);
  const crossBorder = !!(phone.country && marketCountry && phone.country !== marketCountry);

  // 6. score and status
  const hasContact = phone.valid || !!email;
  const { score, breakdown } = scoreLead({
    intent: cls.intent,
    genuine: cls.genuine,
    hasValidPhone: phone.valid,
    hasValidEmail: !!email,
    marketCountry,
    marketCity,
    propertyType: cls.property_type,
    hasBudget: cls.budget_min != null || cls.budget_max != null,
    postedAt: c.postedAt,
    now,
  });
  let status: LeadStatus = statusFor(score);
  let reason: string | null = null;
  if (!hasContact) {
    status = "rejected";
    reason = phone.found ? "invalid_contact" : "no_contact";
  } else if (status === "rejected") {
    reason = "low_score";
  } else if (!marketCountry) {
    status = "review";
    reason = "market_unknown";
  } else if (!marketAllowed(marketCountry, ctx.regions)) {
    status = "review";
    reason = "outside_target_regions";
  }

  const lead: NewLead = {
    origin: c.origin,
    source_platform: c.platform,
    source_url: c.url,
    source_date: c.postedAt,
    buyer_name: c.name,
    phone_e164: phone.e164,
    email,
    phone_hash: phoneHash,
    email_hash: emailHash,
    contact_country: phone.country,
    cross_border: crossBorder,
    market_country: marketCountry,
    market_city: marketCity,
    region,
    property_type: cls.property_type,
    budget_min: cls.budget_min,
    budget_max: cls.budget_max,
    currency: cls.currency,
    timeline: cls.timeline,
    summary: cls.summary,
    language: cls.language,
    text_norm: textNorm,
    score,
    score_breakdown: breakdown,
    status,
    reason,
    consent: c.consent,
    engine: cls.engine,
    raw_post_id: c.rawPostId ?? null,
  };
  const id = await ctx.store.insertLead(lead);
  (await recentFor(ctx)).push({ id, phone_hash: phoneHash, email_hash: emailHash, text_norm: textNorm, created_at: now.toISOString() });
  return { kind: "inserted", status, id, reason };
}
