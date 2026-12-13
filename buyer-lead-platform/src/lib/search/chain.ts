import type { Config } from "../config";
import type { Store } from "../store/types";
import { makeApify, makeExa, makeTavily } from "./providers";
import type { SearchHit, SearchProvider, SearchQuery } from "./types";

export interface ChainResult {
  provider: string;
  hits: SearchHit[];
}

export function monthKey(d = new Date()): string {
  return d.toISOString().slice(0, 7);
}

export function buildProviders(cfg: Config, f: typeof fetch = fetch): SearchProvider[] {
  const map: Record<string, SearchProvider | null> = {
    tavily: cfg.tavilyKey ? makeTavily(cfg.tavilyKey, f) : null,
    exa: cfg.exaKey ? makeExa(cfg.exaKey, f) : null,
    apify: cfg.apifyKey ? makeApify(cfg.apifyKey, f) : null,
  };
  return cfg.searchOrder.map((n) => map[n]).filter((p): p is SearchProvider => !!p);
}

/**
 * Tries providers in order (default tavily, exa, apify). A provider is skipped when it is over its
 * monthly cap and the next one is tried when a call fails. Counts every attempted call.
 */
export function makeChain(cfg: Config, store: Store, providers: SearchProvider[], now: () => Date = () => new Date()) {
  return {
    available: providers.map((p) => p.name),
    async search(q: SearchQuery): Promise<ChainResult> {
      if (!providers.length) throw new Error("no search provider configured (set TAVILY_API_KEY, EXA_API_KEY or APIFY_API_TOKEN)");
      const errors: string[] = [];
      const month = monthKey(now());
      for (const p of providers) {
        const used = await store.usageGet(month, p.name);
        const cap = cfg.caps[p.name] ?? 0;
        if (used >= cap) {
          errors.push(`${p.name}: monthly cap reached (${used}/${cap})`);
          continue;
        }
        try {
          await store.usageAdd(month, p.name, 1);
          const hits = await p.search(q);
          return { provider: p.name, hits };
        } catch (e) {
          errors.push(`${p.name}: ${(e as Error).message}`);
        }
      }
      throw new Error(errors.join(" | "));
    },
  };
}
export type SearchChain = ReturnType<typeof makeChain>;
