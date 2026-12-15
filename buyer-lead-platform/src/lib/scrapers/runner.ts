import type { Config } from "../config";
import type { Fetcher } from "../connectors/polite";
import { maskPII } from "../pipeline/mask";
import type { Store } from "../store/types";
import { LISTING_HINT, listingLinks } from "./core/extract";
import { ScrapeFetcher } from "./core/fetcher";
import { sitemapListingLinks } from "./core/sitemap";
import { canonicalUrl, listingId } from "./core/url";
import { enabledAdapters, getAdapter } from "./registry";
import { sanitizeListing, type Listing, type SiteAdapter } from "./types";

export interface SiteResult {
  slug: string;
  ok: boolean;
  skipped?: string;
  fetched: number;
  candidates: number;
  parsed: number;
  rejected: number;
  inserted: number;
  updated: number;
  error?: string;
}

export interface RunDeps {
  store: Store;
  cfg: Config;
  fetchFn?: Fetcher;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  maxListings?: number;
  deadline?: number; // epoch ms: stop starting new work after this
}

const empty = (slug: string): SiteResult => ({ slug, ok: false, fetched: 0, candidates: 0, parsed: 0, rejected: 0, inserted: 0, updated: 0 });

/** Scrape one site. Never throws: problems end up in the result and in scrape_runs. */
export async function runSite(slug: string, d: RunDeps): Promise<SiteResult> {
  const res = empty(slug);
  const adapter: SiteAdapter | null = getAdapter(slug);
  if (!adapter) return { ...res, skipped: "unknown site" };
  if (!adapter.enabled) return { ...res, skipped: adapter.disabledReason ?? "disabled" };
  if (adapter.mode !== "http") return { ...res, skipped: "browser mode is not run here; use a separate worker" };

  const now = d.now ?? (() => new Date());
  const started = now().toISOString();
  const f = new ScrapeFetcher(d.fetchFn ?? fetch, {
    delayMs: d.cfg.scraperDelayMs,
    timeoutMs: d.cfg.scraperTimeoutMs,
    retries: d.cfg.scraperRetries,
    maxRequests: d.cfg.scraperMaxRequests,
    respectRobots: d.cfg.scraperRespectRobots,
    contactUrl: d.cfg.scraperContactUrl || undefined,
    sleep: d.sleep,
  });
  const max = Math.min(d.maxListings ?? adapter.maxListings ?? d.cfg.scraperMaxListings, 200);

  try {
    const landing = await f.get(adapter.url);
    if (!landing.ok) throw new Error(landing.reason ?? `status ${landing.status}`);
    let links = listingLinks(landing.text, adapter.url, adapter.linkPattern, max * 2);
    if (links.length < 3 && !f.stopped) {
      const more = await sitemapListingLinks(f, adapter.url, adapter.linkPattern ?? LISTING_HINT, max * 2);
      links = [...new Set([...links, ...more])];
    }
    res.candidates = links.length;

    const rows: Listing[] = [];
    for (const link of links.slice(0, max)) {
      if (f.stopped || (d.deadline && Date.now() > d.deadline)) break;
      const page = await f.get(link);
      if (!page.ok) continue;
      res.fetched++;
      let parsed: ReturnType<SiteAdapter["parseListing"]> = null;
      try { parsed = adapter.parseListing(page.text, page.url); } catch { parsed = null; }
      if (!parsed) { res.rejected++; continue; }
      const url = canonicalUrl(page.url) ?? page.url;
      const row = sanitizeListing({
        id: listingId(url),
        source: adapter.slug,
        url,
        title: maskPII(parsed.title ?? "").trim(),
        price: parsed.price ?? null,
        currency: parsed.currency ?? adapter.currency ?? null,
        beds: parsed.beds ?? null,
        baths: parsed.baths ?? null,
        area_sqft: parsed.area_sqft ?? null,
        location: parsed.location ?? null,
        images: parsed.images ?? [],
        description: parsed.description ? maskPII(parsed.description) : null,
        country: adapter.country,
        scrapedAt: now().toISOString(),
      });
      if (!row) { res.rejected++; continue; }
      if (!rows.some((r) => r.id === row.id)) rows.push(row);
      res.parsed++;
    }
    const saved = await d.store.upsertListings(rows);
    res.inserted = saved.inserted;
    res.updated = saved.updated;
    res.ok = !f.stopped;
    if (f.stopped) res.error = f.stopped;
  } catch (e) {
    res.error = (e as Error).message.slice(0, 200);
  }
  try {
    await d.store.recordScrapeRun({ source: slug, started_at: started, finished_at: now().toISOString(), ok: res.ok, fetched: res.fetched, saved: res.inserted + res.updated, error: res.error ?? null });
  } catch { /* logging must not fail the run */ }
  return res;
}

/** Run every enabled site one after another, then mark listings not seen for 14 days as inactive. */
export async function runAll(d: RunDeps): Promise<{ sites: SiteResult[]; deactivated: number }> {
  const sites: SiteResult[] = [];
  for (const a of enabledAdapters()) {
    if (d.deadline && Date.now() > d.deadline) { sites.push({ ...empty(a.slug), skipped: "time budget used" }); continue; }
    sites.push(await runSite(a.slug, d));
  }
  const cutoff = new Date((d.now ?? (() => new Date()))().getTime() - 14 * 86_400_000).toISOString();
  let deactivated = 0;
  try { deactivated = await d.store.deactivateStaleListings(cutoff); } catch { /* ignore */ }
  return { sites, deactivated };
}
