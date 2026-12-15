import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Config } from "../config";
import type { Listing, ListingFilter, ListingRow, ScrapeRun } from "../scrapers/types";
import type { Signal, NewSignal, Decision, Lead, LeadLite, NewLead, NewRawPost, RawPost, Source, Target } from "../types";
import type { LeadQuery, Store } from "./types";

function ok<T>(r: { data: T | null; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as T;
}

const isDeliverable = (l: Lead) =>
  !l.exported_at && !!(l.phone_e164 || l.email) &&
  ((l.status === "qualified" && l.decision !== "rejected") || (l.status === "review" && l.decision === "approved"));

export class SupabaseStore implements Store {
  private db: SupabaseClient;
  constructor(cfg: Config) {
    if (!cfg.supabaseUrl || !cfg.serviceKey) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
    this.db = createClient(cfg.supabaseUrl, cfg.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  get client() { return this.db; }

  async listTargets() { return ok(await this.db.from("targets").select("*").order("created_at"), "targets") as Target[]; }
  async touchTarget(id: string, iso: string) { ok(await this.db.from("targets").update({ last_collected_at: iso }).eq("id", id), "touch target"); }
  async listSources() { return ok(await this.db.from("sources").select("*").order("created_at"), "sources") as Source[]; }

  async knownSignalUrls(urls: string[]) {
    if (!urls.length) return new Set<string>();
    const rows = ok(await this.db.from("demand_signals").select("url").in("url", urls), "known signals") as Array<{ url: string }>;
    return new Set(rows.map((r) => r.url));
  }
  async touchSignals(urls: string[], iso: string) {
    if (urls.length) ok(await this.db.from("demand_signals").update({ last_seen_at: iso }).in("url", urls), "touch signals");
  }
  async insertSignals(rows: NewSignal[]) {
    if (!rows.length) return 0;
    const r = await this.db.from("demand_signals").upsert(rows, { onConflict: "url", ignoreDuplicates: true }).select("id");
    return (ok(r, "insert signals") as unknown[]).length;
  }
  async listSignals(limit: number) {
    return ok(await this.db.from("demand_signals").select("*").order("last_seen_at", { ascending: false }).limit(limit), "signals") as Signal[];
  }
  async upsertListings(rows: Listing[]) {
    if (!rows.length) return { inserted: 0, updated: 0 };
    const ids = rows.map((r) => r.id);
    const have = new Set((ok(await this.db.from("listings").select("id").in("id", ids), "existing listings") as Array<{ id: string }>).map((x) => x.id));
    // first_seen is left out of the payload: the column default sets it on insert and an update never touches it
    const payload = rows.map((r) => ({
      id: r.id, source: r.source, url: r.url, title: r.title, price: r.price, currency: r.currency, beds: r.beds, baths: r.baths,
      area_sqft: r.area_sqft, location: r.location, images: r.images, description: r.description, country: r.country,
      last_seen: r.scrapedAt, active: true,
    }));
    ok(await this.db.from("listings").upsert(payload, { onConflict: "id" }), "upsert listings");
    const updated = rows.filter((r) => have.has(r.id)).length;
    return { inserted: rows.length - updated, updated };
  }
  async deactivateStaleListings(beforeIso: string) {
    const r = await this.db.from("listings").update({ active: false }).eq("active", true).lt("last_seen", beforeIso).select("id");
    return (ok(r, "deactivate listings") as unknown[]).length;
  }
  async listListings(f: ListingFilter) {
    let q = this.db.from("listings").select("*", { count: "exact" });
    if (f.active !== undefined) q = q.eq("active", f.active);
    if (f.source) q = q.eq("source", f.source);
    if (f.country) q = q.eq("country", f.country);
    if (f.minPrice !== undefined) q = q.gte("price", f.minPrice);
    if (f.maxPrice !== undefined) q = q.lte("price", f.maxPrice);
    if (f.minBeds !== undefined) q = q.gte("beds", f.minBeds);
    const r = await q.order("last_seen", { ascending: false }).range(f.offset, f.offset + f.limit - 1);
    if (r.error) throw new Error(`listings: ${r.error.message}`);
    const rows = (r.data ?? []).map((x: Record<string, unknown>) => ({ ...x, scrapedAt: x.last_seen })) as unknown as ListingRow[];
    return { rows, total: r.count ?? rows.length };
  }
  async recordScrapeRun(run: ScrapeRun) { ok(await this.db.from("scrape_runs").insert(run), "scrape run"); }
  async insertRawPosts(posts: NewRawPost[]) {
    if (!posts.length) return 0;
    const r = await this.db.from("raw_posts").upsert(posts, { onConflict: "url", ignoreDuplicates: true }).select("id");
    return (ok(r, "insert raw posts") as unknown[]).length;
  }
  async takeNewRawPosts(limit: number) {
    return ok(await this.db.from("raw_posts").select("*").eq("status", "new").order("created_at").limit(limit), "take raw") as RawPost[];
  }
  async countNewRawPosts() {
    const r = await this.db.from("raw_posts").select("id", { count: "exact", head: true }).eq("status", "new");
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  }
  async markRawPost(id: string, status: "done" | "dropped", reason: string | null) {
    // content is cleared once processed: only what is needed to avoid re-collecting stays (data minimisation)
    ok(await this.db.from("raw_posts").update({ status, reason, content: "" }).eq("id", id), "mark raw");
  }

  async recentLeads(sinceIso: string): Promise<LeadLite[]> {
    return ok(await this.db.from("leads").select("id,phone_hash,email_hash,text_norm,created_at").gte("created_at", sinceIso).limit(5000), "recent leads") as LeadLite[];
  }
  async insertLead(lead: NewLead) {
    const r = await this.db.from("leads").insert(lead).select("id").single();
    return (ok(r, "insert lead") as { id: string }).id;
  }
  async isSuppressed(hashes: string[]) {
    if (!hashes.length) return false;
    const r = await this.db.from("suppressions").select("hash").in("hash", hashes).limit(1);
    return (ok(r, "suppressions") as unknown[]).length > 0;
  }
  async addSuppression(hash: string, kind: "phone" | "email", note: string | null) {
    ok(await this.db.from("suppressions").upsert({ hash, kind, note }, { onConflict: "hash" }), "add suppression");
  }
  async usageGet(month: string, provider: string) {
    const r = await this.db.from("provider_usage").select("calls").eq("month", month).eq("provider", provider).maybeSingle();
    return (ok(r, "usage") as { calls: number } | null)?.calls ?? 0;
  }
  async usageAdd(month: string, provider: string, n: number) {
    ok(await this.db.rpc("increment_usage", { p_month: month, p_provider: provider, p_n: n }), "usage add");
  }

  async listLeads(q: LeadQuery) {
    let b = this.db.from("leads").select("*").order("created_at", { ascending: false }).limit(Math.min(q.limit ?? 100, 500));
    if (q.status) b = b.eq("status", q.status);
    if (q.decision === "none") b = b.is("decision", null);
    else if (q.decision) b = b.eq("decision", q.decision);
    if (q.q) b = b.ilike("summary", `%${q.q.replace(/[%_]/g, "")}%`);
    return ok(await b, "list leads") as Lead[];
  }
  async getLead(id: string) {
    return ok(await this.db.from("leads").select("*").eq("id", id).maybeSingle(), "get lead") as Lead | null;
  }
  async decideLead(id: string, decision: Decision, by: string, note: string | null) {
    ok(await this.db.from("leads").update({ decision, decision_by: by, decision_at: new Date().toISOString(), decision_note: note }).eq("id", id), "decide");
  }
  async deliverableLeads() {
    const rows = ok(await this.db.from("leads").select("*").is("exported_at", null).in("status", ["qualified", "review"]).order("created_at").limit(5000), "deliverable") as Lead[];
    return rows.filter(isDeliverable);
  }
  async markExported(ids: string[], exportId: string, iso: string) {
    for (let i = 0; i < ids.length; i += 200) {
      ok(await this.db.from("leads").update({ exported_at: iso, export_id: exportId }).in("id", ids.slice(i, i + 200)), "mark exported");
    }
  }
  async createExport(by: string, format: string, count: number) {
    const r = await this.db.from("exports").insert({ created_by: by, format, row_count: count }).select("id").single();
    return (ok(r, "create export") as { id: string }).id;
  }
  async anonymiseByHash(hashes: string[]) {
    if (!hashes.length) return 0;
    const patch = { buyer_name: null, phone_e164: null, email: null, summary: "[removed on request]", text_norm: "", status: "rejected", reason: "removal_request", source_url: null };
    let n = 0;
    for (const col of ["phone_hash", "email_hash"]) {
      const r = await this.db.from("leads").update(patch).in(col, hashes).select("id");
      n += (ok(r, "anonymise") as unknown[]).length;
    }
    return n;
  }
  async stats() {
    const out: Record<string, number> = {};
    for (const s of ["qualified", "review", "rejected"]) {
      const r = await this.db.from("leads").select("id", { count: "exact", head: true }).eq("status", s);
      out[s] = r.count ?? 0;
    }
    const raw = await this.db.from("raw_posts").select("id", { count: "exact", head: true }).eq("status", "new");
    out.raw_new = raw.count ?? 0;
    out.deliverable = (await this.deliverableLeads()).length;
    const ex = await this.db.from("leads").select("id", { count: "exact", head: true }).not("exported_at", "is", null);
    out.exported = ex.count ?? 0;
    out.leads = out.qualified + out.review + out.rejected;
    return out;
  }
  async audit(actor: string, action: string, entity: string, entityId: string | null, meta?: unknown) {
    await this.db.from("audit_log").insert({ actor, action, entity, entity_id: entityId, meta: meta ?? null });
  }
}
