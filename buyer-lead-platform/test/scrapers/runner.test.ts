import { describe, expect, it } from "vitest";
import { ADAPTERS, enabledAdapters, getAdapter } from "../../src/lib/scrapers/registry";
import { runAll, runSite } from "../../src/lib/scrapers/runner";
import { MemoryStore } from "../../src/lib/store/memory";
import { cfg } from "../helpers";
import { fx } from "./fixtures";

const c = { ...cfg, scraperDelayMs: 0, scraperRetries: 0 };
const res = (b: string, s = 200) => new Response(b, { status: s });
const fakeSite = (routes: Record<string, string | number>, log: string[] = []) => (async (u: string) => {
  log.push(u);
  const v = routes[u];
  return v === undefined ? res("", 404) : typeof v === "number" ? res("", v) : res(v);
}) as never;
const nosleep = async () => {};
const base = (store: MemoryStore, fetchFn: never, robots = true) => ({ store, cfg: { ...c, scraperRespectRobots: robots }, fetchFn, sleep: nosleep });

describe("registry", () => {
  it("has 10 enabled sites and 4 disabled behind a reason", () => {
    expect(ADAPTERS).toHaveLength(14);
    expect(enabledAdapters().map((a) => a.slug).sort()).toEqual(["aqarcity", "cunningham-country", "deal-app-saudi", "distress-ae", "findyway", "hommits", "preloved", "qatar-living", "thibrh", "title-sales"]);
    for (const s of ["property-finder-uae", "property-finder-qatar", "gumtree-uk", "rightmove"]) {
      const a = getAdapter(s)!;
      expect(a.enabled).toBe(false);
      expect(a.disabledReason).toBeTruthy();
    }
  });
  it("a disabled site makes no requests", async () => {
    const log: string[] = [];
    const r = await runSite("rightmove", base(new MemoryStore(), fakeSite({}, log)));
    expect(r.skipped).toBeTruthy();
    expect(log).toEqual([]);
  });
  it("an unknown slug is skipped, not thrown", async () => {
    expect((await runSite("nope", base(new MemoryStore(), fakeSite({})))).skipped).toBe("unknown site");
  });
  it("every adapter parses a generic listing and ignores a non-listing", () => {
    for (const a of enabledAdapters()) {
      expect(a.parseListing(fx("findyway-listing.html"), a.url)?.title).toBeTruthy();
      expect(a.parseListing(fx("not-a-listing.html"), a.url)).toBeNull();
    }
  });
});

describe("findyway end to end", () => {
  const routes = {
    "https://findyway.com/robots.txt": "User-agent: *\nDisallow: /admin",
    "https://findyway.com/": fx("findyway-landing.html"),
    "https://findyway.com/properties/villa-for-sale-palm-jumeirah-1001": fx("findyway-listing.html"),
    "https://findyway.com/properties/apartment-marina-1002/?utm_source=x": fx("plain-listing.html"),
    "https://findyway.com/properties/studio-jvc-1003": fx("not-a-listing.html"),
  };
  it("saves valid listings, masks contact details, and records the run", async () => {
    const store = new MemoryStore();
    const r = await runSite("findyway", base(store, fakeSite(routes)));
    expect(r).toMatchObject({ ok: true, candidates: 3, fetched: 3, parsed: 2, rejected: 1, inserted: 2, updated: 0 });
    const villa = store.listings.find((l) => l.title.includes("Villa"))!;
    expect(villa).toMatchObject({ source: "findyway", country: "AE", price: 12_500_000, currency: "AED", beds: 5, active: true });
    expect(villa.description).not.toMatch(/\+971|@/);
    expect(JSON.stringify(store.listings)).not.toMatch(/0501234567|agent@example/);
    expect(store.scrapeRuns).toHaveLength(1);
    expect(store.scrapeRuns[0]).toMatchObject({ source: "findyway", ok: true, saved: 2 });
  });
  it("a second run updates instead of duplicating and keeps first_seen", async () => {
    const store = new MemoryStore();
    await runSite("findyway", { ...base(store, fakeSite(routes)), now: () => new Date("2026-12-01T00:00:00Z") });
    const r2 = await runSite("findyway", { ...base(store, fakeSite(routes)), now: () => new Date("2026-12-10T00:00:00Z") });
    expect(r2).toMatchObject({ inserted: 0, updated: 2 });
    expect(store.listings).toHaveLength(2);
    expect(store.listings[0].first_seen).toBe("2026-12-01T00:00:00.000Z");
    expect(store.listings[0].last_seen).toBe("2026-12-10T00:00:00.000Z");
  });
  it("stops the site on a 403 mid-run and records the error", async () => {
    const store = new MemoryStore();
    const log: string[] = [];
    const r = await runSite("findyway", base(store, fakeSite({ ...routes, "https://findyway.com/properties/apartment-marina-1002/?utm_source=x": 403 }, log)));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/403/);
    expect(log.some((u) => u.endsWith("studio-jvc-1003"))).toBe(false);
    expect(store.scrapeRuns[0].ok).toBe(false);
  });
  it("ignores robots.txt by default (flag off) but still scrapes politely", async () => {
    const store = new MemoryStore();
    const log: string[] = [];
    await runSite("findyway", base(store, fakeSite({ ...routes, "https://findyway.com/robots.txt": "User-agent: *\nDisallow: /properties" }, log), false));
    expect(log.some((u) => u.endsWith("robots.txt"))).toBe(false);
    expect(store.listings.length).toBeGreaterThan(0);
  });

  it("does not fetch pages robots.txt disallows when respectRobots is on", async () => {
    const store = new MemoryStore();
    const log: string[] = [];
    await runSite("findyway", base(store, fakeSite({ ...routes, "https://findyway.com/robots.txt": "User-agent: *\nDisallow: /properties" }, log)));
    expect(log.filter((u) => u.includes("/properties/"))).toEqual([]);
    expect(store.listings).toHaveLength(0);
  });
  it("records an error when the landing page is unreachable and never throws", async () => {
    const store = new MemoryStore();
    const r = await runSite("findyway", base(store, (async () => { throw new Error("offline"); }) as never));
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();
    expect(store.scrapeRuns).toHaveLength(1);
  });
});

describe("aqarcity end to end", () => {
  it("reads Arabic listings and sets the Saudi defaults", async () => {
    const store = new MemoryStore();
    const routes = {
      "https://www.aqarcity.com/robots.txt": "User-agent: *\nDisallow: /admin/",
      "https://www.aqarcity.com/": fx("aqarcity-landing.html"),
      "https://www.aqarcity.com/property/32067": fx("aqarcity-listing.html"),
      "https://www.aqarcity.com/property/31312": fx("aqarcity-listing.html").replace("حي الرمال", "حي النرجس"),
      "https://www.aqarcity.com/property/32063": fx("aqarcity-listing.html"),
    };
    const r = await runSite("aqarcity", base(store, fakeSite(routes)));
    expect(r.ok).toBe(true);
    expect(r.parsed).toBe(3);
    expect(store.listings.every((l) => l.country === "SA" && l.currency === "SAR" && l.price === 500_000 && l.beds === 3)).toBe(true);
    expect(JSON.stringify(store.listings)).not.toMatch(/0555754441/);
  });
});

describe("sitemap fallback and cleanup", () => {
  it("uses the sitemap when the landing page has few links", async () => {
    const store = new MemoryStore();
    const routes = {
      "https://hommits.com/robots.txt": "User-agent: *\nAllow: /\nSitemap: https://hommits.com/sitemap.xml",
      "https://hommits.com/": "<html><body>no links</body></html>",
      "https://hommits.com/sitemap.xml": "<urlset><url><loc>https://hommits.com/listings/12345</loc></url><url><loc>https://hommits.com/blog/post</loc></url></urlset>",
      "https://hommits.com/listings/12345": fx("plain-listing.html"),
    };
    const r = await runSite("hommits", base(store, fakeSite(routes)));
    expect(r).toMatchObject({ ok: true, parsed: 1 });
    expect(store.listings[0].country).toBe("US");
  });
  it("marks listings not seen for 14 days as inactive", async () => {
    const store = new MemoryStore();
    store.listings.push({ id: "old00000000000000", source: "x", url: "https://x.com/1", title: "Old", price: null, currency: null, beds: null, baths: null, area_sqft: null, location: null, images: [], description: null, country: "AE", scrapedAt: "2026-11-01T00:00:00Z", first_seen: "2026-11-01T00:00:00Z", last_seen: "2026-11-01T00:00:00Z", active: true });
    const out = await runAll({ ...base(store, fakeSite({})), now: () => new Date("2026-12-15T00:00:00Z") });
    expect(out.deactivated).toBe(1);
    expect(store.listings[0].active).toBe(false);
    const q = await store.listListings({ limit: 10, offset: 0, active: true });
    expect(q.total).toBe(0);
  });
});
