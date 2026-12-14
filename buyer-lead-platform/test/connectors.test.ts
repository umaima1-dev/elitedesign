import { describe, expect, it } from "vitest";
import { parseRobots, robotsAllows, PoliteClient } from "../src/lib/connectors/polite";
import { labelled, parseRequirement, requirementLinks } from "../src/lib/connectors/propertyconnect";
import { blockedReason, runnable } from "../src/lib/connectors/registry";
import { collectSignals } from "../src/lib/connectors/signals";
import { cfg, seeded } from "./helpers";

const ROBOTS = `User-agent: *\nDisallow: /api/\nDisallow: /admin\nAllow: /requirements\nSitemap: https://propertyconnect.ae/sitemap.xml`;
const INDEX = `<a href="https://propertyconnect.ae/requirements/damac-lagoons-4bed-townhouse-to-buy-c182b1">x</a>
<a href="/requirements/al-jaddaf-1bed-apartment-to-buy-512475">y</a><a href="/communities/damac-lagoons">no</a>`;
const page = (extra = "") => `<html><head><title>Buyer Wanted</title></head><body><h1>4-bedroom townhouse wanted in Damac Lagoons</h1>
<p>Buyer looking for 4BR Townhouse. ${extra}</p><h2>Buyer brief</h2><div>Budget</div><div>AED 2M–3M</div><div>Bedrooms</div><div>4</div>
<div>Property type</div><div>Townhouse</div><div>Intent</div><div>Buy</div><div>Preferred area</div><div>Damac Lagoons, Dubai</div><div>Timeline</div><div>Flexible</div>
<p>Learn more about DAMAC Lagoons</p></body></html>`;

const resp = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/html" } });
const fakeFetch = (routes: Record<string, string | number>, log: string[] = []) => async (url: string) => {
  log.push(url);
  const v = routes[url];
  if (v === undefined) return resp("", 404);
  return typeof v === "number" ? resp("", v) : resp(v);
};
const nosleep = async () => {};

describe("robots", () => {
  it("applies the wildcard group and longest match", () => {
    const r = parseRobots(ROBOTS);
    expect(robotsAllows(r, "/requirements/x")).toBe(true);
    expect(robotsAllows(r, "/api/search")).toBe(false);
    expect(robotsAllows(r, "/admin/users")).toBe(false);
    expect(robotsAllows(r, "/anything")).toBe(true);
  });
  it("a named group for our bot replaces the wildcard group", () => {
    const r = parseRobots("User-agent: *\nAllow: /\n\nUser-agent: BuyerLeadBot\nDisallow: /");
    expect(robotsAllows(r, "/requirements")).toBe(false);
  });
});

describe("PoliteClient", () => {
  it("skips pages robots.txt disallows and never fetches them", async () => {
    const log: string[] = [];
    const c = new PoliteClient(fakeFetch({ "https://x.example/robots.txt": ROBOTS }, log) as never, { delayMs: 0, maxRequests: 10, sleep: nosleep });
    const r = await c.get("https://x.example/api/data");
    expect(r.html).toBeNull();
    expect(log).toEqual(["https://x.example/robots.txt"]);
  });
  it("fails closed when robots.txt cannot be read", async () => {
    const c = new PoliteClient((async () => { throw new Error("net"); }) as never, { delayMs: 0, maxRequests: 10, sleep: nosleep });
    expect((await c.get("https://x.example/a")).reason).toMatch(/robots/);
  });
  it("stops for good on 403 and does not retry", async () => {
    const log: string[] = [];
    const c = new PoliteClient(fakeFetch({ "https://x.example/robots.txt": "", "https://x.example/a": 403 }, log) as never, { delayMs: 0, maxRequests: 10, sleep: nosleep });
    await c.get("https://x.example/a");
    const n = log.length;
    expect((await c.get("https://x.example/b")).html).toBeNull();
    expect(log.length).toBe(n);
  });
  it("respects the request cap and sends an honest user agent", async () => {
    let ua = "";
    const f = async (_u: string, init?: RequestInit) => { ua = String((init?.headers as Record<string, string>)["user-agent"]); return resp("ok"); };
    const c = new PoliteClient(f as never, { delayMs: 0, maxRequests: 2, sleep: nosleep, contact: "https://example.com/bot" });
    await c.get("https://x.example/a");
    expect(ua).toContain("BuyerLeadBot");
    expect((await c.get("https://x.example/b")).reason).toBe("request cap reached");
  });
});

describe("PropertyConnect parsing", () => {
  it("finds requirement links only", () => {
    expect(requirementLinks(INDEX)).toEqual([
      "https://propertyconnect.ae/requirements/damac-lagoons-4bed-townhouse-to-buy-c182b1",
      "https://propertyconnect.ae/requirements/al-jaddaf-1bed-apartment-to-buy-512475",
    ]);
  });
  it("reads the labelled fields", () => {
    const s = parseRequirement("https://propertyconnect.ae/requirements/a", page())!;
    expect(s).toMatchObject({ area: "Damac Lagoons, Dubai", property_type: "townhouse", bedrooms: 4, budget_min: 2_000_000, budget_max: 3_000_000, currency: "AED", timeline: "flexible", market_country: "AE" });
  });
  it("handles an 'up to' budget", () => {
    const html = page().replace("AED 2M–3M", "Up to AED 3M");
    const s = parseRequirement("https://propertyconnect.ae/requirements/a", html)!;
    expect(s.budget_min).toBeNull();
    expect(s.budget_max).toBe(3_000_000);
  });
  it("ignores tenant requirements", () => {
    expect(parseRequirement("u", page().replace("<div>Buy</div>", "<div>Rent</div>"))).toBeNull();
  });
  it("contains no personal data fields", () => {
    const s = parseRequirement("https://propertyconnect.ae/requirements/a", page("Call me on +971 50 123 4567"))!;
    expect(JSON.stringify(s)).not.toMatch(/971|@/);
  });
  it("labelled() tolerates missing labels", () => {
    expect(labelled("Budget AED 1M Timeline Flexible")).toEqual({ Budget: "AED 1M", Timeline: "Flexible" });
  });
});

describe("gating", () => {
  const src = (over: object) => ({ id: "p", name: "PC", domain: "propertyconnect.ae", kind: "website" as const, approved: true, approved_by: "a", approved_at: "x", approval_note: "n", terms_url: null, export_reference: false, active: true, scrape_allowed: true, ...over });
  it("requires approved, active and scrape_allowed", () => {
    expect(runnable(src({}))).not.toBeNull();
    expect(runnable(src({ approved: false }))).toBeNull();
    expect(runnable(src({ active: false }))).toBeNull();
    expect(runnable(src({ scrape_allowed: false }))).toBeNull();
  });
  it("never runs for sources whose terms prohibit scraping, even if flagged", () => {
    expect(blockedReason("www.buyerslist.com.au")).toMatch(/13\(d\)/);
    expect(runnable(src({ domain: "buyerslist.com.au" }))).toBeNull();
    expect(blockedReason("m.facebook.com")).not.toBeNull();
    expect(blockedReason("buyerscout.com")).toMatch(/section 11/);
    for (const d of ["uae.dubizzle.com", "gumtree.com", "gumtree.com.au", "aqarcity.net", "propertytribes.com", "expatriates.com"]) expect(blockedReason(d)).not.toBeNull();
  });
  it("collectSignals does nothing for an unapproved source", async () => {
    const store = seeded();
    store.sources.push(src({ approved: false }) as never);
    const log: string[] = [];
    const r = await collectSignals(store, cfg, fakeFetch({}, log) as never, nosleep);
    expect(r.sources).toBe(0);
    expect(log).toEqual([]);
  });
});

describe("collectSignals end to end", () => {
  const approved = { id: "p", name: "PC", domain: "propertyconnect.ae", kind: "website" as const, approved: true, approved_by: "a", approved_at: "x", approval_note: "n", terms_url: null, export_reference: false, active: true, scrape_allowed: true };
  const routes = {
    "https://propertyconnect.ae/robots.txt": ROBOTS,
    "https://propertyconnect.ae/requirements": INDEX,
    "https://propertyconnect.ae/requirements/damac-lagoons-4bed-townhouse-to-buy-c182b1": page(),
    "https://propertyconnect.ae/requirements/al-jaddaf-1bed-apartment-to-buy-512475": page().replace("Damac Lagoons, Dubai", "Al Jaddaf, Dubai"),
  };
  it("stores signals, then only touches known pages on the next run", async () => {
    const store = seeded();
    store.sources.push(approved as never);
    const c = { ...cfg, signalDelayMs: 0 };
    const log: string[] = [];
    const r1 = await collectSignals(store, c, fakeFetch(routes, log) as never, nosleep);
    expect(r1).toMatchObject({ sources: 1, fetched: 2, inserted: 2 });
    expect(store.leads.length).toBe(0); // signals are never leads
    expect(store.raw.length).toBe(0);
    log.length = 0;
    const r2 = await collectSignals(store, c, fakeFetch(routes, log) as never, nosleep);
    expect(r2).toMatchObject({ fetched: 0, inserted: 0, seen: 2 });
    expect(log.filter((u) => u.includes("/requirements/"))).toEqual([]);
  });
  it("stops when the site blocks us", async () => {
    const store = seeded();
    store.sources.push(approved as never);
    const r = await collectSignals(store, { ...cfg, signalDelayMs: 0 }, fakeFetch({ ...routes, "https://propertyconnect.ae/requirements": 403 }) as never, nosleep);
    expect(r.inserted).toBe(0);
    expect(r.skipped.join()).toMatch(/blocked \(403\)/);
  });
});
