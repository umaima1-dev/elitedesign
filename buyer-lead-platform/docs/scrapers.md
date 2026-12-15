# Listing scrapers

Reads property listings (inventory for sale) from public pages into the `listings` table. These are **not buyer leads**:
nothing here feeds the lead pipeline, and phone numbers and emails are masked out of titles and descriptions before saving.

## Set up
1. Run `supabase/migrations/003_listings.sql` (after 001 and 002).
2. Set `SCRAPER_CONTACT_URL` (a page saying who runs the scraper) and the Supabase variables.
3. Try one site without a database: `npm run scrape:site -- findyway --dry --max 3`
4. Save to the database: `npm run scrape:site -- findyway` or `npm run scrape:all`
5. Schedule: `.github/workflows/scrape.yml` runs `scrape:all` daily (needs secrets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, variable `SCRAPER_CONTACT_URL`).
   `POST /api/scrape?slug=<site>` with `Authorization: Bearer $CRON_SECRET` runs one site from Vercel (HTTP-only, 60 s limit).

`npm run scrape:site -- --list` shows every site and whether it is on. `npm run scrape:test` runs the scraper tests (no network).

## How it works
`lib/scrapers/core/`: `fetcher.ts` (robots.txt only if `SCRAPER_RESPECT_ROBOTS=true`, off by default as the owner decided; 2 s delay per site, retry 429/503 with backoff, timeouts, same-site redirects only,
stops the whole site on 401/403), `extract.ts` (JSON-LD, OpenGraph/meta, prices, beds/baths/area, listing links), `sitemap.ts` (fallback).
`lib/scrapers/sites/<slug>.ts`: one adapter per site. `registry.ts` lists them. `runner.ts` has `runSite(slug)` and `runAll()`.
Listings are upserted by id (hash of the canonical URL) with `first_seen` / `last_seen`; anything unseen for 14 days is marked inactive.
Every run is logged in `scrape_runs`.

## Switching a site on or off
Set `enabled` in its adapter file. Property Finder (UAE, Qatar), Gumtree UK and Rightmove are `enabled: false` with a reason.
There is no proxy rotation, fingerprint spoofing or captcha handling, and none will be added.

## Tuning an adapter to its site
Each adapter currently uses the generic extractor and a default link pattern (`/propert|listing|for-sale|/ad/|/p/|detail|/1234…/`).
To pin one to its site: save a real listing page into `lib/scrapers/__fixtures__/<slug>-listing.html` and the landing page as
`<slug>-landing.html`, set `linkPattern` in the adapter, add a `refine(html, url, generic)` for any field the generic extractor misses,
and add assertions in `test/scrapers/`. The fixtures in the folder now are synthetic.

## robots.txt (opt-in)

robots.txt checking is **off by default** (owner's decision: permission is confirmed per site and kept on file).
Set `SCRAPER_RESPECT_ROBOTS=true` to fetch and obey it (fail-closed if unreadable). Everything else stays on
regardless of the flag: 2 s per-host delay, retries with backoff on 429/503, immediate stop on 401/403 (no proxy
rotation, no header spoofing), https and same-site redirects only, honest user agent with `SCRAPER_CONTACT_URL`,
per-site `enabled` flag. Browser-mode sites (Tier B: Property Finder, Gumtree UK, Rightmove) stay disabled.
