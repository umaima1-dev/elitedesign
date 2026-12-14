import type { Config } from "../config";
import type { Store } from "../store/types";
import { PoliteClient, type Fetcher } from "./polite";
import { runnable } from "./registry";

export interface SignalResult {
  sources: number;
  fetched: number;
  inserted: number;
  seen: number;
  skipped: string[];
}

/** Reads public demand pages of approved sources. Stores anonymous signals only; never creates leads. */
export async function collectSignals(store: Store, cfg: Config, f: Fetcher = fetch, sleep?: (ms: number) => Promise<void>): Promise<SignalResult> {
  const res: SignalResult = { sources: 0, fetched: 0, inserted: 0, seen: 0, skipped: [] };
  const client = new PoliteClient(f, { delayMs: cfg.signalDelayMs, maxRequests: cfg.signalMaxRequests, contact: cfg.botContact || undefined, sleep });
  for (const src of await store.listSources()) {
    const conn = runnable(src);
    if (!conn) continue;
    res.sources++;
    const idx = await client.get(conn.indexUrl);
    if (!idx.html) { res.skipped.push(`${src.domain}: ${idx.reason}`); continue; }
    const links = conn.links(idx.html).filter((u) => new URL(u).hostname.replace(/^www\./, "") === conn.domain);
    const known = await store.knownSignalUrls(links);
    await store.touchSignals(links.filter((u) => known.has(u)), new Date().toISOString());
    res.seen += known.size;
    const rows = [];
    for (const u of links.filter((x) => !known.has(x))) {
      const page = await client.get(u);
      if (!page.html) { res.skipped.push(`${u}: ${page.reason}`); if (client.stopped || page.reason === "request cap reached") break; continue; }
      res.fetched++;
      const row = conn.parse(u, page.html);
      if (row) rows.push(row);
    }
    res.inserted += await store.insertSignals(rows);
  }
  return res;
}
