export type Region = "UAE" | "GCC" | "UK" | "US" | "AU" | "CROSS";
export type LeadStatus = "qualified" | "review" | "rejected";
export type Decision = "approved" | "rejected";
export type Origin = "web" | "form" | "import";

export interface Target {
  id: string;
  name: string;
  region: Region;
  queries: string[];
  active: boolean;
  last_collected_at: string | null;
}

export interface Source {
  id: string;
  name: string;
  domain: string;
  kind: "website" | "forum" | "social" | "manual";
  approved: boolean;
  approved_by: string | null;
  approved_at: string | null;
  approval_note: string | null;
  terms_url: string | null;
  export_reference: boolean;
  active: boolean;
  scrape_allowed: boolean;
  scrape_note?: string | null;
}

export interface RawPost {
  id: string;
  url: string;
  source_domain: string;
  title: string | null;
  content: string;
  published_at: string | null;
  provider: string;
  status: "new" | "done" | "dropped";
  reason: string | null;
}
export type NewRawPost = Omit<RawPost, "id" | "status" | "reason">;

export interface Classification {
  is_buyer: boolean;
  seller_or_agent: boolean;
  spam: boolean;
  intent: number; // 0..1
  genuine: number; // 0..1
  property_type: string | null;
  market_country: string | null; // ISO-2
  market_city: string | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: string | null;
  timeline: string | null;
  summary: string;
  language: string | null;
  engine: "gemini" | "groq" | "rules" | "form";
}

export interface Consent {
  basis: "public_post" | "form_consent" | "staff_import";
  wording_version: string | null;
  note: string | null;
  at: string;
}

export interface ScoreBreakdown {
  intent: number;
  contact: number;
  genuineness: number;
  specificity: number;
  freshness: number;
}

export interface NewLead {
  origin: Origin;
  source_platform: string;
  source_url: string | null;
  source_date: string | null;
  buyer_name: string | null;
  phone_e164: string | null;
  email: string | null;
  phone_hash: string | null;
  email_hash: string | null;
  contact_country: string | null;
  cross_border: boolean;
  market_country: string | null;
  market_city: string | null;
  region: Region | null;
  property_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: string | null;
  timeline: string | null;
  summary: string;
  language: string | null;
  text_norm: string;
  score: number;
  score_breakdown: ScoreBreakdown;
  status: LeadStatus;
  reason: string | null;
  consent: Consent;
  engine: string;
  raw_post_id: string | null;
}

export interface Lead extends NewLead {
  id: string;
  created_at: string;
  decision: Decision | null;
  decision_by: string | null;
  decision_at: string | null;
  decision_note: string | null;
  exported_at: string | null;
  export_id: string | null;
}

export type LeadLite = Pick<Lead, "id" | "phone_hash" | "email_hash" | "text_norm" | "created_at">;

export interface Candidate {
  origin: Origin;
  platform: string;
  url: string | null;
  postedAt: string | null;
  name: string | null;
  text: string; // unmasked, never sent to AI as is
  phoneRaw?: string | null;
  emailRaw?: string | null;
  fields?: Partial<Classification>; // structured input (form / import)
  consent: Consent;
  rawPostId?: string | null;
}

/** Anonymous demand read from a public page. No personal data; never a lead. */
export interface NewSignal {
  url: string;
  source_domain: string;
  market_country: string | null;
  area: string | null;
  property_type: string | null;
  bedrooms: number | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: string | null;
  timeline: string | null;
  title: string | null;
}
export interface Signal extends NewSignal { id: string; first_seen_at: string; last_seen_at: string }
