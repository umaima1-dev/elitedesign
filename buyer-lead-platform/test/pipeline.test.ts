import { describe, expect, it } from "vitest";
import { ingest } from "../src/lib/pipeline/ingest";
import { runPipeline } from "../src/lib/pipeline/run";
import { scoreLead, statusFor } from "../src/lib/pipeline/score";
import { findDuplicate, normalizeText, similarity } from "../src/lib/pipeline/dedupe";
import { buildCsv, safeCell, COLUMNS } from "../src/lib/export";
import { makeChain } from "../src/lib/search/chain";
import { collect } from "../src/lib/pipeline/collect";
import type { SearchProvider } from "../src/lib/search/types";
import { cfg, classifier, seeded } from "./helpers";

const web = (text: string, over: Record<string, unknown> = {}) => ({
  origin: "web" as const, platform: "propforum.example", url: "https://propforum.example/t/1",
  postedAt: new Date().toISOString(), name: null, text,
  consent: { basis: "public_post" as const, wording_version: null, note: "public", at: new Date().toISOString() },
  ...over,
});

describe("scoring", () => {
  it("adds up to 100 for a perfect lead", () => {
    const s = scoreLead({ intent: 1, genuine: 1, hasValidPhone: true, hasValidEmail: true, marketCountry: "AE", marketCity: "Dubai", propertyType: "villa", hasBudget: true, postedAt: new Date().toISOString() });
    expect(s.score).toBe(100);
  });
  it("applies the thresholds", () => {
    expect([statusFor(70), statusFor(69), statusFor(50), statusFor(49)]).toEqual(["qualified", "review", "review", "rejected"]);
  });
});

describe("dedupe", () => {
  it("matches by hash or near-identical text", () => {
    const recent = [{ id: "1", phone_hash: "abc", email_hash: null, text_norm: normalizeText("want to buy a villa in dubai marina budget three million within six months"), created_at: "" }];
    expect(findDuplicate({ phone_hash: "abc", email_hash: null, text_norm: "x" }, recent)).toBeTruthy();
    expect(findDuplicate({ phone_hash: null, email_hash: null, text_norm: normalizeText("Want to buy a villa in Dubai Marina, budget three million within six months!") }, recent)).toBeTruthy();
    expect(similarity("a b c d e f", "x y z q r s")).toBe(0);
  });
});

describe("ingest", () => {
  it("qualifies a complete buyer post", async () => {
    const store = seeded();
    const out = await ingest(web("I want to buy a villa in Dubai, budget AED 3M, within 3 months. Call me on +971 50 123 4567"), { store, cfg, classifier: classifier(), regions: ["UAE", "UK"] });
    expect(out.kind).toBe("inserted");
    if (out.kind === "inserted") expect(out.status).toBe("qualified");
    expect(store.leads[0].phone_e164).toBe("+971501234567");
    expect(store.leads[0].summary).not.toContain("971");
    expect(store.leads[0].consent.basis).toBe("public_post");
  });
  it("drops agents and renters", async () => {
    const store = seeded();
    const ctx = { store, cfg, classifier: classifier(), regions: ["UAE" as const] };
    expect((await ingest(web("We offer luxury villas, contact us today +971501234567 to book a viewing"), ctx)).kind).toBe("dropped");
    expect((await ingest(web("Looking to rent a flat in Dubai, call +971501234567 anytime please"), ctx)).kind).toBe("dropped");
  });
  it("rejects a post with no contact, keeps it for records", async () => {
    const store = seeded();
    const out = await ingest(web("I want to buy an apartment in Dubai Marina, budget AED 1.2M this year"), { store, cfg, classifier: classifier(), regions: ["UAE"] });
    expect(out).toMatchObject({ kind: "inserted", status: "rejected", reason: "no_contact" });
  });
  it("rejects numbers that cannot exist", async () => {
    const store = seeded();
    const out = await ingest(web("I want to buy a villa in Dubai budget AED 3M, my number +971 11 111 1111"), { store, cfg, classifier: classifier(), regions: ["UAE"] });
    expect(out).toMatchObject({ status: "rejected", reason: "invalid_contact" });
  });
  it("sends out-of-target leads to review, not the bin", async () => {
    const store = seeded();
    const out = await ingest(web("I want to buy a house in Sydney, budget AUD 1.2M within 2 months, +61 412 345 678"), { store, cfg, classifier: classifier(), regions: ["UAE", "UK"] });
    expect(out).toMatchObject({ kind: "inserted", status: "review", reason: "outside_target_regions" });
  });
  it("removes duplicates and honours suppression", async () => {
    const store = seeded();
    const ctx = { store, cfg, classifier: classifier(), regions: ["UAE" as const] };
    const t = "I want to buy a villa in Dubai, budget AED 3M, within 3 months. Call me on +971 50 123 4567";
    expect((await ingest(web(t), ctx)).kind).toBe("inserted");
    expect(await ingest(web(t + " thanks"), ctx)).toEqual({ kind: "dropped", reason: "duplicate" });
    const hash = store.leads[0].phone_hash!;
    store.suppressions.set(hash, "removal");
    const ctx2 = { store, cfg, classifier: classifier(), regions: ["UAE" as const] };
    expect(await ingest(web("Want to buy apartment in Dubai marina budget AED 900k +971 50 123 4567 asap"), ctx2)).toEqual({ kind: "dropped", reason: "suppressed" });
  });
});

describe("search chain", () => {
  const ok = (name: SearchProvider["name"], url: string): SearchProvider => ({ name, search: async () => [{ url, title: "t", content: "I want to buy a villa", publishedAt: null }] });
  const bad = (name: SearchProvider["name"]): SearchProvider => ({ name, search: async () => { throw new Error("429"); } });

  it("falls back when a provider fails", async () => {
    const store = seeded();
    const chain = makeChain(cfg, store, [bad("tavily"), ok("exa", "https://propforum.example/a")]);
    const r = await chain.search({ query: "q", includeDomains: [], maxResults: 5, days: 30 });
    expect(r.provider).toBe("exa");
  });
  it("skips a provider over its monthly cap", async () => {
    const store = seeded();
    const month = new Date().toISOString().slice(0, 7);
    await store.usageAdd(month, "tavily", 900);
    const chain = makeChain(cfg, store, [ok("tavily", "https://a"), ok("exa", "https://b")]);
    expect((await chain.search({ query: "q", includeDomains: [], maxResults: 5, days: 30 })).provider).toBe("exa");
  });
  it("reports every failure when all providers fail", async () => {
    const chain = makeChain(cfg, seeded(), [bad("tavily"), bad("exa"), bad("apify")]);
    await expect(chain.search({ query: "q", includeDomains: [], maxResults: 5, days: 30 })).rejects.toThrow(/tavily.*exa.*apify/);
  });
});

describe("collect + run", () => {
  it("keeps only approved-source hits and processes them end to end", async () => {
    const store = seeded();
    const provider: SearchProvider = {
      name: "tavily",
      search: async () => [
        { url: "https://propforum.example/t/9", title: "Buyer wanted", content: "I want to buy a villa in Dubai, budget AED 3M, within 3 months. +971 50 123 4567", publishedAt: new Date().toISOString() },
        { url: "https://blocked.example/t/1", title: "x", content: "I want to buy a villa in Dubai +971501234568", publishedAt: null },
        { url: "https://other.example/t/1", title: "x", content: "I want to buy a villa in Dubai +971501234569", publishedAt: null },
      ],
    };
    const chain = makeChain(cfg, store, [provider]);
    const stats = await runPipeline({ stage: "all", store, cfg, chain, classifier: classifier() });
    expect(stats.collect?.inserted).toBe(1);
    expect(stats.collect?.discarded).toBe(4); // 2 hits x 2 queries
    expect(stats.qualified).toBe(1);
    expect(store.leads).toHaveLength(1);
    expect(store.leads[0].source_platform).toBe("propforum.example");
  });
  it("collects nothing without an approved source", async () => {
    const store = seeded();
    store.sources.forEach((s) => (s.approved = false));
    const chain = makeChain(cfg, store, []);
    const r = await collect(store, cfg, chain);
    expect(r.note).toMatch(/no approved sources/);
  });
});

describe("export", () => {
  it("builds a csv with the agreed columns and neutralises formulas", async () => {
    const store = seeded();
    await ingest(web("I want to buy a villa in Dubai, budget AED 3M, within 3 months. Call me on +971 50 123 4567"), { store, cfg, classifier: classifier(), regions: ["UAE"] });
    store.leads[0].buyer_name = "=HYPERLINK(\"x\")";
    const csv = buildCsv(store.leads, store.sources);
    expect(csv.startsWith("﻿" + COLUMNS.join(","))).toBe(true);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("+971501234567");
    expect(csv).toContain("\r\n");
    expect(safeCell("+971501234567", "phone")).toBe("+971501234567");
    expect(safeCell("+abc")).toBe("'+abc");
  });
  it("never exports the same lead twice", async () => {
    const store = seeded();
    await ingest(web("I want to buy a villa in Dubai, budget AED 3M, within 3 months. Call me on +971 50 123 4567"), { store, cfg, classifier: classifier(), regions: ["UAE"] });
    expect(await store.deliverableLeads()).toHaveLength(1);
    await store.markExported([store.leads[0].id], "e1", new Date().toISOString());
    expect(await store.deliverableLeads()).toHaveLength(0);
  });
});
