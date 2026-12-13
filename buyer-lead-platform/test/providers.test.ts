import { describe, expect, it } from "vitest";
import { getConfig } from "../src/lib/config";
import { makeClassifier, parseModelJson } from "../src/lib/pipeline/llm";
import { makeApify, makeExa, makeTavily } from "../src/lib/search/providers";

type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (c: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    const r = handler({ url: String(url), init });
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const q = { query: "buy villa dubai", includeDomains: ["a.com", "b.com"], maxResults: 5, days: 30 };

describe("search providers", () => {
  it("tavily: sends bearer key, include_domains and maps results", async () => {
    const { f, calls } = fakeFetch(() => ({ body: { results: [{ url: "https://a.com/1", title: "T", content: "C", published_date: "2026-12-01" }] } }));
    const hits = await makeTavily("tk", f).search(q);
    expect(calls[0].url).toBe("https://api.tavily.com/search");
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe("Bearer tk");
    const body = JSON.parse(calls[0].init.body as string);
    expect(body.include_domains).toEqual(["a.com", "b.com"]);
    expect(hits[0]).toMatchObject({ url: "https://a.com/1", title: "T", content: "C" });
    expect(hits[0].publishedAt).toMatch(/^2026-12-01/);
  });
  it("exa: sends x-api-key and maps text", async () => {
    const { f, calls } = fakeFetch(() => ({ body: { results: [{ url: "https://b.com/2", title: "T2", text: "body", publishedDate: "2026-11-30T10:00:00Z" }] } }));
    const hits = await makeExa("ek", f).search(q);
    expect((calls[0].init.headers as Record<string, string>)["x-api-key"]).toBe("ek");
    expect(JSON.parse(calls[0].init.body as string).includeDomains).toEqual(["a.com", "b.com"]);
    expect(hits[0].content).toBe("body");
  });
  it("apify: builds a site: query and reads organicResults", async () => {
    const { f, calls } = fakeFetch(() => ({ body: [{ organicResults: [{ url: "https://a.com/3", title: "T3", description: "D3" }] }] }));
    const hits = await makeApify("ak", f).search(q);
    expect(calls[0].url).toContain("apify~google-search-scraper/run-sync-get-dataset-items");
    expect(JSON.parse(calls[0].init.body as string).queries).toContain("site:a.com OR site:b.com");
    expect(hits[0]).toMatchObject({ url: "https://a.com/3", content: "D3" });
  });
  it("throws on errors so the chain can fall back", async () => {
    const { f } = fakeFetch(() => ({ status: 429, body: {} }));
    await expect(makeTavily("k", f).search(q)).rejects.toThrow("tavily 429");
    await expect(makeExa("k", f).search(q)).rejects.toThrow("exa 429");
    await expect(makeApify("k", f).search(q)).rejects.toThrow("apify 429");
  });
});

describe("classifier: Gemini, then Groq, then rules", () => {
  const post = "I want to buy a villa in Dubai, budget AED 3M, call me on +971 50 123 4567 or ali@mail.com";
  const json = { is_buyer: true, seller_or_agent: false, spam: false, intent: 0.9, genuine: 0.9, property_type: "villa", market_country: "ae", market_city: "Dubai", budget_min: null, budget_max: 3000000, currency: "aed", timeline: null, summary: "Wants a villa in Dubai", language: "en" };

  it("never sends contact details to the AI", async () => {
    const cfg = getConfig({ GEMINI_API_KEY: "g" });
    const { f, calls } = fakeFetch(() => ({ body: { candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] } }));
    const c = await makeClassifier(cfg, f).classify(post);
    const sent = calls[0].init.body as string;
    expect(sent).not.toMatch(/971|ali@mail/);
    expect(c.engine).toBe("gemini");
    expect(c.market_country).toBe("AE");
    expect(c.currency).toBe("AED");
  });
  it("falls back to Groq when Gemini fails", async () => {
    const cfg = getConfig({ GEMINI_API_KEY: "g", GROQ_API_KEY: "q" });
    const { f } = fakeFetch(({ url }) => url.includes("googleapis") ? { status: 500, body: {} } : { body: { choices: [{ message: { content: JSON.stringify(json) } }] } });
    expect((await makeClassifier(cfg, f).classify(post)).engine).toBe("groq");
  });
  it("falls back to rules when both fail or there are no keys", async () => {
    const cfg = getConfig({ GEMINI_API_KEY: "g", GROQ_API_KEY: "q" });
    const { f } = fakeFetch(() => ({ status: 500, body: {} }));
    expect((await makeClassifier(cfg, f).classify(post)).engine).toBe("rules");
    expect((await makeClassifier(getConfig({}), f).classify(post)).engine).toBe("rules");
  });
  it("stops calling AI after the per-run cap", async () => {
    const cfg = getConfig({ GEMINI_API_KEY: "g", AI_MAX_PER_RUN: "1" });
    const { f, calls } = fakeFetch(() => ({ body: { candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] } }));
    const c = makeClassifier(cfg, f);
    await c.classify(post);
    expect((await c.classify(post)).engine).toBe("rules");
    expect(calls).toHaveLength(1);
  });
  it("parses fenced or messy model output and rejects garbage", () => {
    expect(parseModelJson("```json\n" + JSON.stringify(json) + "\n```")?.is_buyer).toBe(true);
    expect(parseModelJson("no json here")).toBeNull();
  });
});
