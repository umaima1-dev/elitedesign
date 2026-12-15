/**
 * Run the listing scrapers from a terminal or a GitHub Actions cron.
 *   npm run scrape:all
 *   npm run scrape:site -- findyway
 *   npm run scrape:site -- findyway --dry     (no database; prints what would be saved)
 * Flags: --max N (listings per site), --list (show sites and their enabled flag)
 */
import { getConfig } from "../src/lib/config";
import { getAdapter, ADAPTERS } from "../src/lib/scrapers/registry";
import { runAll, runSite } from "../src/lib/scrapers/runner";
import { MemoryStore } from "../src/lib/store/memory";
import { SupabaseStore } from "../src/lib/store/supabase";

async function main() {
  const args = process.argv.slice(2);
  const flag = (n: string) => args.includes(n);
  const val = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const cfg = getConfig();

  if (flag("--list")) {
    for (const a of ADAPTERS) console.log(`${a.enabled ? "on " : "off"}  ${a.slug.padEnd(22)} ${a.country}  ${a.url}${a.enabled ? "" : `   (${a.disabledReason})`}`);
    return;
  }
  const site = flag("--all") ? null : val("--site") ?? args.find((a) => !a.startsWith("--"));
  if (!flag("--all") && !site) { console.error("Usage: scrape --all | --site <slug> [--dry] [--max N] | --list"); process.exit(2); }
  if (site && !getAdapter(site)) { console.error(`Unknown site: ${site}. Use --list.`); process.exit(2); }

  const dry = flag("--dry");
  const store = dry ? new MemoryStore() : new SupabaseStore(cfg);
  const maxListings = val("--max") ? Number(val("--max")) : undefined;
  if (!cfg.scraperContactUrl) console.warn("Note: SCRAPER_CONTACT_URL is not set; the user agent will not include a contact page.");

  const out = site ? await runSite(site, { store, cfg, maxListings }) : await runAll({ store, cfg, maxListings });
  console.log(JSON.stringify(out, null, 2));
  if (dry && store instanceof MemoryStore) {
    for (const l of store.listings.slice(0, 10)) console.log(`- ${l.title} | ${l.currency ?? ""} ${l.price ?? ""} | ${l.beds ?? "?"}bd | ${l.location ?? ""} | ${l.url}`);
    if (store.listings.length > 10) console.log(`… and ${store.listings.length - 10} more`);
  }
  const failed = (site ? [out as { ok: boolean; skipped?: string }] : (out as { sites: Array<{ ok: boolean; skipped?: string }> }).sites).filter((s) => !s.ok && !s.skipped);
  if (failed.length) process.exitCode = 1;
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
