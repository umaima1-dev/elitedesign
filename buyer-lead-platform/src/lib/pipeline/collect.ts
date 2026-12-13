import type { Config } from "../config";
import type { SearchChain } from "../search/chain";
import type { Store } from "../store/types";
import type { NewRawPost, Source, Target } from "../types";

export function hostMatches(host: string, domain: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  const d = domain.toLowerCase().replace(/^www\./, "");
  return h === d || h.endsWith("." + d);
}

export function approvedDomain(url: string, sources: Source[]): Source | null {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  return sources.find((s) => s.approved && s.active && hostMatches(host, s.domain)) ?? null;
}

export function pickQueries(targets: Target[], max: number, now: Date): Array<{ target: Target; query: string }> {
  const active = targets.filter((t) => t.active && t.queries.length);
  active.sort((a, b) => (a.last_collected_at ?? "").localeCompare(b.last_collected_at ?? ""));
  const bucket = Math.floor(now.getTime() / 7_200_000);
  return active.slice(0, max).map((t) => ({ target: t, query: t.queries[bucket % t.queries.length] }));
}

export interface CollectResult {
  queries: number;
  inserted: number;
  discarded: number;
  errors: string[];
  note?: string;
}

/** Searches only approved sources and keeps only results whose host matches an approved source. */
export async function collect(store: Store, cfg: Config, chain: SearchChain, now = new Date()): Promise<CollectResult> {
  const res: CollectResult = { queries: 0, inserted: 0, discarded: 0, errors: [] };
  const sources = (await store.listSources()).filter((s) => s.approved && s.active && s.kind !== "manual");
  if (!sources.length) return { ...res, note: "no approved sources: nothing collected" };
  const domains = sources.map((s) => s.domain);
  const picks = pickQueries(await store.listTargets(), cfg.maxQueriesPerRun, now);
  for (const { target, query } of picks) {
    try {
      const r = await chain.search({ query, includeDomains: domains, maxResults: cfg.resultsPerQuery, days: cfg.freshDays });
      res.queries++;
      const rows: NewRawPost[] = [];
      for (const h of r.hits) {
        const src = approvedDomain(h.url, sources);
        if (!src) {
          res.discarded++;
          continue;
        }
        const content = [h.title, h.content].filter(Boolean).join("\n").trim();
        if (!content) continue;
        rows.push({
          url: h.url,
          source_domain: src.domain,
          title: h.title,
          content: content.slice(0, 4000),
          published_at: h.publishedAt,
          provider: r.provider,
        });
      }
      res.inserted += await store.insertRawPosts(rows);
      await store.touchTarget(target.id, now.toISOString());
    } catch (e) {
      res.errors.push(`${target.name}: ${(e as Error).message}`);
    }
  }
  return res;
}
