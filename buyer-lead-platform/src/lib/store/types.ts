import type { Listing, ListingFilter, ListingRow, ScrapeRun } from "../scrapers/types";
import type { Signal, NewSignal, Lead, LeadLite, NewLead, NewRawPost, RawPost, Source, Target, Decision } from "../types";

export interface LeadQuery {
  status?: string;
  q?: string;
  limit?: number;
  decision?: "none" | Decision;
}

export interface Store {
  listTargets(): Promise<Target[]>;
  touchTarget(id: string, iso: string): Promise<void>;
  listSources(): Promise<Source[]>;
  insertRawPosts(posts: NewRawPost[]): Promise<number>;
  takeNewRawPosts(limit: number): Promise<RawPost[]>;
  countNewRawPosts(): Promise<number>;
  markRawPost(id: string, status: "done" | "dropped", reason: string | null): Promise<void>;
  recentLeads(sinceIso: string): Promise<LeadLite[]>;
  insertLead(lead: NewLead): Promise<string>;
  isSuppressed(hashes: string[]): Promise<boolean>;
  addSuppression(hash: string, kind: "phone" | "email", note: string | null): Promise<void>;
  usageGet(month: string, provider: string): Promise<number>;
  usageAdd(month: string, provider: string, n: number): Promise<void>;
  listLeads(q: LeadQuery): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | null>;
  decideLead(id: string, decision: Decision, by: string, note: string | null): Promise<void>;
  deliverableLeads(): Promise<Lead[]>;
  markExported(ids: string[], exportId: string, iso: string): Promise<void>;
  createExport(by: string, format: string, count: number): Promise<string>;
  anonymiseByHash(hashes: string[]): Promise<number>;
  stats(): Promise<Record<string, number>>;
  knownSignalUrls(urls: string[]): Promise<Set<string>>;
  touchSignals(urls: string[], iso: string): Promise<void>;
  insertSignals(rows: NewSignal[]): Promise<number>;
  listSignals(limit: number): Promise<Signal[]>;
  upsertListings(rows: Listing[]): Promise<{ inserted: number; updated: number }>;
  deactivateStaleListings(beforeIso: string): Promise<number>;
  listListings(f: ListingFilter): Promise<{ rows: ListingRow[]; total: number }>;
  recordScrapeRun(run: ScrapeRun): Promise<void>;
  audit(actor: string, action: string, entity: string, entityId: string | null, meta?: unknown): Promise<void>;
}
