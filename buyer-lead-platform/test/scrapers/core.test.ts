import { describe, expect, it } from "vitest";
import { extract, listingLinks, parsePrice, parseSpecs, sitemapLocs } from "../../src/lib/scrapers/core/extract";
import { canonicalUrl, listingId } from "../../src/lib/scrapers/core/url";
import { sanitizeListing } from "../../src/lib/scrapers/types";
import { fx } from "./fixtures";

describe("urls", () => {
  it("canonicalises and gives a stable id", () => {
    const a = canonicalUrl("https://www.Findyway.com/properties/x-1/?utm_source=a&b=2#top");
    expect(a).toBe("https://findyway.com/properties/x-1?b=2");
    expect(listingId("https://findyway.com/properties/x-1?b=2&utm_x=1")).toBe(listingId("https://www.findyway.com/properties/x-1/?b=2"));
    expect(canonicalUrl("ftp://x.com/a")).toBeNull();
  });
});

describe("extract", () => {
  it("reads JSON-LD first", () => {
    const e = extract(fx("findyway-listing.html"), "https://findyway.com/properties/x", { currency: "AED" });
    expect(e).toMatchObject({ title: "5 Bed Villa in Palm Jumeirah", price: 12_500_000, currency: "AED", beds: 5, baths: 6, area_sqft: 6997, isListing: true });
    expect(e.location).toBe("Frond K, Palm Jumeirah, Dubai");
    expect(e.images).toEqual(["https://findyway.com/img/v1.jpg", "https://findyway.com/img/v2.jpg", "https://findyway.com/img/villa.jpg"]);
  });
  it("falls back to visible text (UK)", () => {
    const e = extract(fx("plain-listing.html"), "https://x.co.uk/p/1", { currency: "GBP" });
    expect(e).toMatchObject({ price: 325_000, currency: "GBP", beds: 2, baths: 1, area_sqft: 850 });
  });
  it("reads Arabic text with riyal and square metres", () => {
    const e = extract(fx("aqarcity-listing.html"), "https://www.aqarcity.com/property/32063", { currency: "SAR" });
    expect(e).toMatchObject({ price: 500_000, currency: "SAR", beds: 3, baths: 2, area_sqft: 1292, isListing: true });
  });
  it("does not treat a contact page as a listing", () => {
    expect(extract(fx("not-a-listing.html"), "https://x.com/contact").isListing).toBe(false);
  });
  it("parses prices and specs", () => {
    expect(parsePrice("AED 1.5M apartment")).toEqual({ price: 1_500_000, currency: "AED" });
    expect(parsePrice("2,500,000 SAR")).toEqual({ price: 2_500_000, currency: "SAR" });
    expect(parsePrice("$450k", "AUD")).toEqual({ price: 450_000, currency: "AUD" });
    expect(parsePrice("no price here")).toBeNull();
    expect(parseSpecs("Studio, 40 sqm")).toEqual({ beds: 0, baths: null, area_sqft: 431 });
    expect(parseSpecs("99 bedrooms").beds).toBeNull();
  });
});

describe("links", () => {
  it("keeps same-site listing links only", () => {
    const l = listingLinks(fx("findyway-landing.html"), "https://findyway.com/");
    expect(l).toEqual([
      "https://findyway.com/properties/villa-for-sale-palm-jumeirah-1001",
      "https://findyway.com/properties/apartment-marina-1002/?utm_source=x",
      "https://findyway.com/properties/studio-jvc-1003",
    ]);
  });
  it("reads sitemap locs", () => {
    expect(sitemapLocs("<urlset><url><loc>https://a.com/p/1</loc></url><url><loc> https://a.com/p/2 </loc></url></urlset>")).toEqual(["https://a.com/p/1", "https://a.com/p/2"]);
  });
});

describe("sanitizeListing", () => {
  const ok = { id: "abcdefgh12345678", source: "findyway", url: "https://findyway.com/p/1", title: "Villa", price: 100, currency: "AED", beds: 3, baths: 2, area_sqft: 900, location: "Dubai", images: [], description: null, country: "AE", scrapedAt: "2026-12-15T00:00:00Z" };
  it("accepts a valid listing", () => expect(sanitizeListing(ok)).toEqual(ok));
  it("nulls invalid optional values instead of failing", () => {
    const r = sanitizeListing({ ...ok, price: -5, beds: 99, currency: "dirham", images: ["nope", "https://a.com/i.jpg"] });
    expect(r).toMatchObject({ price: null, beds: null, currency: null, images: ["https://a.com/i.jpg"] });
  });
  it("drops listings without a title or url, and never throws", () => {
    expect(sanitizeListing({ ...ok, title: "" })).toBeNull();
    expect(sanitizeListing({ ...ok, url: "nope" })).toBeNull();
    expect(sanitizeListing(null)).toBeNull();
    expect(sanitizeListing("x")).toBeNull();
  });
});
