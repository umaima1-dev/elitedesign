import { randomUUID } from "node:crypto";
import type { Listing, ListingFilter, ListingRow, ScrapeRun } from "../scrapers/types";
import type { Signal, NewSignal, Decision, Lead, LeadLite, NewLead, NewRawPost, RawPost, Source, Target } from "../types";
import type { LeadQuery, Store } from "./types";

/** In-memory store used by tests and for trying the pipeline without a database. */
export class MemoryStore implements Store {
  targets: Target[] = [];
  sources: Source[] = [];
  raw: RawPost[] = [];
  leads: Lead[] = [];
  suppressions = new Map<string, string>();
  usage = new Map<string, number>();
  exports: Array<{ id: string; by: string; format: string; count: number }> = [];
  auditLog: Array<{ actor: string; action: string; entity: string; entityId: string | null; meta?: unknown }> = [];

  async listTargets() { return this.targets; }
  async touchTarget(id: string, iso: string) {
    const t = this.targets.find((x) => x.id === id);
    if (t) t.last_collected_at = iso;
  }
  signals: Signal[] = [];
  listings: ListingRow[] = [];
  scrapeRuns: ScrapeRun[] = [];
  async upsertListings(rows: Listing[]) {
    let inserted = 0, updated = 0;
    for (const r of rows) {
      const cur = this.listings.find((l) => l.id === r.id);
      if (cur) { Object.assign(cur, r, { last_seen: r.scrapedAt, active: true }); updated++; }
      else { this.listings.push({ ...r, first_seen: r.scrapedAt, last_seen: r.scrapedAt, active: true }); inserted++; }
    }
    return { inserted, updated };
  }
  async deactivateStaleListings(beforeIso: string) {
    const stale = this.listings.filter((l) => l.active && l.last_seen < beforeIso);
    stale.forEach((l) => { l.active = false; });
    return stale.length;
  }
  async listListings(f: ListingFilter) {
    let r = this.listings.filter((l) => (f.active === undefined ? true : l.active === f.active));
    if (f.source) r = r.filter((l) => l.source === f.source);
    if (f.country) r = r.filter((l) => l.country === f.country);
    if (f.minPrice !== undefined) r = r.filter((l) => l.price !== null && l.price >= f.minPrice!);
    if (f.maxPrice !== undefined) r = r.filter((l) => l.price !== null && l.price <= f.maxPrice!);
    if (f.minBeds !== undefined) r = r.filter((l) => l.beds !== null && l.beds >= f.minBeds!);
    r = r.sort((a, b) => b.last_seen.localeCompare(a.last_seen));
    return { rows: r.slice(f.offset, f.offset + f.limit), total: r.length };
  }
  async recordScrapeRun(run: ScrapeRun) { this.scrapeRuns.push(run); }
  async knownSignalUrls(urls: string[]) { return new Set(this.signals.filter((s) => urls.includes(s.url)).map((s) => s.url)); }
  async touchSignals(urls: string[], iso: string) { this.signals.forEach((s) => { if (urls.includes(s.url)) s.last_seen_at = iso; }); }
  async insertSignals(rows: NewSignal[]) {
    let n = 0;
    for (const r of rows) {
      if (this.signals.some((s) => s.url === r.url)) continue;
      const now = new Date().toISOString();
      this.signals.push({ ...r, id: randomUUID(), first_seen_at: now, last_seen_at: now });
      n++;
    }
    return n;
  }
  async listSignals(limit: number) { return this.signals.slice(0, limit); }
  async listSources() { return this.sources; }
  async insertRawPosts(posts: NewRawPost[]) {
    let n = 0;
    for (const p of posts) {
      if (this.raw.some((r) => r.url === p.url)) continue;
      this.raw.push({ ...p, id: randomUUID(), status: "new", reason: null });
      n++;
    }
    return n;
  }
  async takeNewRawPosts(limit: number) { return this.raw.filter((r) => r.status === "new").slice(0, limit); }
  async countNewRawPosts() { return this.raw.filter((r) => r.status === "new").length; }
  async markRawPost(id: string, status: "done" | "dropped", reason: string | null) {
    const r = this.raw.find((x) => x.id === id);
    if (r) { r.status = status; r.reason = reason; r.content = ""; }
  }
  async recentLeads(sinceIso: string): Promise<LeadLite[]> {
    return this.leads.filter((l) => l.created_at >= sinceIso).map(({ id, phone_hash, email_hash, text_norm, created_at }) => ({ id, phone_hash, email_hash, text_norm, created_at }));
  }
  async insertLead(lead: NewLead) {
    const id = randomUUID();
    this.leads.push({ ...lead, id, created_at: new Date().toISOString(), decision: null, decision_by: null, decision_at: null, decision_note: null, exported_at: null, export_id: null });
    return id;
  }
  async isSuppressed(hashes: string[]) { return hashes.some((h) => this.suppressions.has(h)); }
  async addSuppression(hash: string, _kind: "phone" | "email", note: string | null) { this.suppressions.set(hash, note ?? ""); }
  async usageGet(month: string, provider: string) { return this.usage.get(`${month}:${provider}`) ?? 0; }
  async usageAdd(month: string, provider: string, n: number) {
    const k = `${month}:${provider}`;
    this.usage.set(k, (this.usage.get(k) ?? 0) + n);
  }
  async listLeads(q: LeadQuery) {
    let r = [...this.leads];
    if (q.status) r = r.filter((l) => l.status === q.status);
    if (q.decision === "none") r = r.filter((l) => !l.decision);
    else if (q.decision) r = r.filter((l) => l.decision === q.decision);
    if (q.q) { const s = q.q.toLowerCase(); r = r.filter((l) => l.summary.toLowerCase().includes(s)); }
    return r.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, q.limit ?? 100);
  }
  async getLead(id: string) { return this.leads.find((l) => l.id === id) ?? null; }
  async decideLead(id: string, decision: Decision, by: string, note: string | null) {
    const l = this.leads.find((x) => x.id === id);
    if (l) Object.assign(l, { decision, decision_by: by, decision_at: new Date().toISOString(), decision_note: note });
  }
  async deliverableLeads() {
    return this.leads.filter((l) => !l.exported_at && !!(l.phone_e164 || l.email) &&
      ((l.status === "qualified" && l.decision !== "rejected") || (l.status === "review" && l.decision === "approved")));
  }
  async markExported(ids: string[], exportId: string, iso: string) {
    for (const l of this.leads) if (ids.includes(l.id)) { l.exported_at = iso; l.export_id = exportId; }
  }
  async createExport(by: string, format: string, count: number) {
    const id = randomUUID();
    this.exports.push({ id, by, format, count });
    return id;
  }
  async anonymiseByHash(hashes: string[]) {
    let n = 0;
    for (const l of this.leads) {
      if ((l.phone_hash && hashes.includes(l.phone_hash)) || (l.email_hash && hashes.includes(l.email_hash))) {
        Object.assign(l, { buyer_name: null, phone_e164: null, email: null, summary: "[removed on request]", text_norm: "", status: "rejected", reason: "removal_request" });
        n++;
      }
    }
    return n;
  }
  async stats() {
    const c: Record<string, number> = { leads: this.leads.length, raw_new: this.raw.filter((r) => r.status === "new").length };
    for (const s of ["qualified", "review", "rejected"]) c[s] = this.leads.filter((l) => l.status === s).length;
    c.deliverable = (await this.deliverableLeads()).length;
    c.exported = this.leads.filter((l) => l.exported_at).length;
    return c;
  }
  async audit(actor: string, action: string, entity: string, entityId: string | null, meta?: unknown) {
    this.auditLog.push({ actor, action, entity, entityId, meta });
  }
}
