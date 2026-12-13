import type { SearchHit, SearchProvider, SearchQuery } from "./types";

type Fetch = typeof fetch;

function iso(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export function makeTavily(key: string, f: Fetch = fetch): SearchProvider {
  return {
    name: "tavily",
    async search(q: SearchQuery): Promise<SearchHit[]> {
      const r = await f("https://api.tavily.com/search", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          query: q.query,
          max_results: Math.min(q.maxResults, 20),
          include_domains: q.includeDomains,
          search_depth: "basic",
          topic: "general",
          time_range: q.days <= 31 ? "month" : "year",
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`tavily ${r.status}`);
      const j = (await r.json()) as { results?: Array<{ url?: string; title?: string; content?: string; published_date?: string }> };
      return (j.results ?? [])
        .filter((x) => x.url)
        .map((x) => ({ url: x.url!, title: x.title ?? null, content: x.content ?? "", publishedAt: iso(x.published_date) }));
    },
  };
}

export function makeExa(key: string, f: Fetch = fetch): SearchProvider {
  return {
    name: "exa",
    async search(q: SearchQuery): Promise<SearchHit[]> {
      const start = new Date(Date.now() - q.days * 86_400_000).toISOString();
      const r = await f("https://api.exa.ai/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key },
        body: JSON.stringify({
          query: q.query,
          numResults: Math.min(q.maxResults, 25),
          includeDomains: q.includeDomains,
          startPublishedDate: start,
          type: "auto",
          contents: { text: { maxCharacters: 1500 } },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`exa ${r.status}`);
      const j = (await r.json()) as { results?: Array<{ url?: string; title?: string; text?: string; publishedDate?: string }> };
      return (j.results ?? [])
        .filter((x) => x.url)
        .map((x) => ({ url: x.url!, title: x.title ?? null, content: x.text ?? "", publishedAt: iso(x.publishedDate) }));
    },
  };
}

/** Apify Google Search Scraper actor, run synchronously. Last-resort fallback (uses Apify credits). */
export function makeApify(token: string, f: Fetch = fetch): SearchProvider {
  return {
    name: "apify",
    async search(q: SearchQuery): Promise<SearchHit[]> {
      const sites = q.includeDomains.slice(0, 8).map((d) => `site:${d}`).join(" OR ");
      const query = sites ? `${q.query} (${sites})` : q.query;
      const url = `https://api.apify.com/v2/acts/apify~google-search-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=45`;
      const r = await f(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ queries: query, resultsPerPage: Math.min(q.maxResults, 20), maxPagesPerQuery: 1 }),
        signal: AbortSignal.timeout(55000),
      });
      if (!r.ok) throw new Error(`apify ${r.status}`);
      const items = (await r.json()) as Array<{
        organicResults?: Array<{ url?: string; title?: string; description?: string; date?: string }>;
        url?: string;
        title?: string;
        description?: string;
      }>;
      const hits: SearchHit[] = [];
      for (const it of Array.isArray(items) ? items : []) {
        for (const o of it.organicResults ?? []) {
          if (o.url) hits.push({ url: o.url, title: o.title ?? null, content: o.description ?? "", publishedAt: iso(o.date) });
        }
        if (it.url && !it.organicResults) hits.push({ url: it.url, title: it.title ?? null, content: it.description ?? "", publishedAt: null });
      }
      return hits;
    },
  };
}
