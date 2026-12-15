import { describe, expect, it } from "vitest";
import { ScrapeFetcher } from "../../src/lib/scrapers/core/fetcher";

const res = (body: string, status = 200, headers: Record<string, string> = {}) => new Response(body, { status, headers });
const opts = { respectRobots: true, delayMs: 0, timeoutMs: 1000, retries: 2, maxRequests: 50, sleep: async () => {} };
const mk = (routes: Record<string, () => Response>, log: string[] = [], o = {}) =>
  new ScrapeFetcher((async (u: string) => { log.push(u); const r = routes[u]; return r ? r() : res("", 404); }) as never, { ...opts, ...o });

describe("ScrapeFetcher", () => {
  it("makes no robots.txt request when respectRobots is off (default)", async () => {
    const log: string[] = [];
    const f = mk({ "https://a.com/private": () => res("ok") }, log, { respectRobots: false });
    expect((await f.get("https://a.com/private")).ok).toBe(true);
    expect(log).toEqual(["https://a.com/private"]);
    const g = new ScrapeFetcher((async (u: string) => { log.push(u); return res("ok"); }) as never, { delayMs: 0, timeoutMs: 1000, retries: 0, maxRequests: 5, sleep: async () => {} });
    await g.get("https://b.com/x");
    expect(log.some((u) => u.endsWith("robots.txt"))).toBe(false);
  });
  it("does not fetch pages robots.txt disallows", async () => {
    const log: string[] = [];
    const f = mk({ "https://a.com/robots.txt": () => res("User-agent: *\nDisallow: /private") }, log);
    const p = await f.get("https://a.com/private/x");
    expect(p.ok).toBe(false);
    expect(p.reason).toMatch(/robots/);
    expect(log).toEqual(["https://a.com/robots.txt"]);
  });
  it("fails closed when robots.txt cannot be read", async () => {
    const f = new ScrapeFetcher((async () => { throw new Error("down"); }) as never, { ...opts, retries: 0 });
    expect((await f.get("https://a.com/x")).reason).toMatch(/robots/);
  });
  it("allows everything when robots.txt is 404", async () => {
    const f = mk({ "https://a.com/x": () => res("hello") });
    expect((await f.get("https://a.com/x")).text).toBe("hello");
  });
  it("stops the whole site on 403 and sends no more requests", async () => {
    const log: string[] = [];
    const f = mk({ "https://a.com/robots.txt": () => res(""), "https://a.com/x": () => res("", 403) }, log);
    const r = await f.get("https://a.com/x");
    expect(r.reason).toMatch(/403/);
    const n = log.length;
    expect((await f.get("https://a.com/y")).ok).toBe(false);
    expect(log.length).toBe(n);
    expect(f.stopped).toBeTruthy();
  });
  it("retries 503 with backoff then succeeds", async () => {
    let n = 0;
    const waits: number[] = [];
    const f = new ScrapeFetcher((async (u: string) => (u.endsWith("robots.txt") ? res("") : ++n < 3 ? res("", 503) : res("ok"))) as never, { ...opts, delayMs: 100, sleep: async (ms) => { waits.push(ms); } });
    expect((await f.get("https://a.com/x")).text).toBe("ok");
    expect(n).toBe(3);
    expect(waits.filter((w) => w >= 200).length).toBeGreaterThan(0);
  });
  it("gives up on persistent 429 without stopping the site", async () => {
    const f = mk({ "https://a.com/robots.txt": () => res(""), "https://a.com/x": () => res("", 429) });
    const r = await f.get("https://a.com/x");
    expect(r.ok).toBe(false);
    expect(f.stopped).toBeNull();
  });
  it("follows same-site redirects but not cross-site ones", async () => {
    const f = mk({
      "https://a.com/robots.txt": () => res(""),
      "https://a.com/old": () => res("", 301, { location: "/new" }),
      "https://a.com/new": () => res("moved"),
      "https://a.com/out": () => res("", 302, { location: "https://evil.example/x" }),
    });
    expect((await f.get("https://a.com/old")).text).toBe("moved");
    expect((await f.get("https://a.com/out")).reason).toMatch(/another site/);
  });
  it("sends an honest user agent with the contact URL and waits between requests", async () => {
    const seen: string[] = [];
    const waits: number[] = [];
    const f = new ScrapeFetcher((async (_u: string, init?: RequestInit) => { seen.push(String((init?.headers as Record<string, string>)["user-agent"])); return res(""); }) as never,
      { ...opts, delayMs: 2000, contactUrl: "https://example.com/bot", sleep: async (ms) => { waits.push(ms); } });
    await f.get("https://a.com/x");
    expect(seen[0]).toBe("BuyerLeadScraper/1.0 (+https://example.com/bot)");
    expect(waits.length).toBeGreaterThan(0);
  });
  it("enforces the request cap and https only", async () => {
    const f = mk({ "https://a.com/robots.txt": () => res(""), "https://a.com/x": () => res("x") }, [], { maxRequests: 2 });
    expect((await f.get("https://a.com/x")).ok).toBe(true);
    expect((await f.get("https://a.com/x")).reason).toBe("request cap reached");
    expect((await f.get("http://a.com/x")).reason).toBe("https only");
  });
});
