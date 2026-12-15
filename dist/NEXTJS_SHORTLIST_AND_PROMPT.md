# Shortlist (14 sites that returned listing candidates)

Taken from your Python run. "Links" = candidate listing links found on the landing page.

## Tier A: start here (10 sites)
| # | Site | URL | Country | Links | Mode |
|---|------|-----|---------|-------|------|
| 3 | FindyWay | https://findyway.com/ | AE | 37 | http |
| 6 | Distress.ae | https://distress.ae/ | AE | 5 | http |
| 10 | Aqarcity | https://www.aqarcity.com/ | AE | 68 | http |
| 11 | Thibrh | https://thibrh.com/ | SA | 1 | http |
| 13 | Deal App Saudi | https://dealapp.sa/ | SA | 2 | http |
| 18 | Qatar Living | https://www.qatarliving.com/ | QA | 5 | http |
| 23 | Cunningham & Country | https://www.cunninghamandcountry.co.uk/ | UK | 9 | http |
| 26 | Preloved | https://www.preloved.co.uk/ | UK | 1 | http |
| 30 | Hommits | https://hommits.com/ | US | 4 | http |
| 40 | Title Sales | https://titlesales.com.au/ | AU | 5 | http |

## Tier B: works technically, but needs a licence or written permission first (4 sites)
| # | Site | URL | Country | Links | Why |
|---|------|-----|---------|-------|-----|
| 9 | Property Finder UAE | https://www.propertyfinder.ae/ | AE | 176 | Terms restrict scraping; ask for a feed or partner API |
| 19 | Property Finder Qatar | https://www.propertyfinder.qa/ | QA | 142 | Same |
| 25 | Gumtree UK | https://www.gumtree.com/ | UK | 85 | Classifieds terms restrict automated access; check before use |
| 28 | Rightmove | https://www.rightmove.co.uk/ | UK | 12 | Terms prohibit scraping; use licensed feeds |

Check each site's terms before storing or republishing its data. Your Tier A sites are small and likely fine for research, but "likely" is not a legal check.

---

# Prompt to paste into Claude Code (in your Next.js project)

Attach `scraper.mjs`, `package.json` and `sites.json` from `scrapers-node.zip` with it.

```
I have a Next.js project (App Router, TypeScript). I want to integrate a set of
Node.js real-estate listing scrapers into it. I've attached scraper.mjs (working
prototype), package.json and sites.json (45 sites; I only want the shortlist below).

FIRST, inspect the repo: Next.js version, package manager, existing database/ORM,
deployment target (Vercel or self-hosted), and lint/test setup. Tell me what you
found, then follow the plan. Ask me only if something blocks you.

SITES (enable these 10 only; keep the other 4 behind `enabled: false` until I confirm
I have permission):
Enabled: findyway, distress-ae, aqarcity, thibrh, deal-app-saudi, qatar-living,
cunningham-country, preloved, hommits, title-sales
Disabled by default: property-finder-uae, property-finder-qatar, gumtree-uk, rightmove

REQUIREMENTS
1. Structure
   - lib/scrapers/core/: fetcher (optional robots.txt check, per-host rate limit with delay,
     retry with backoff on 429/503, timeouts), extract() (JSON-LD, OpenGraph, meta,
     prices, listing links), sitemap fallback. Port these from scraper.mjs, in TypeScript.
   - lib/scrapers/sites/<slug>.ts: one adapter per enabled site with
     { slug, name, url, country, mode: 'http' | 'browser', enabled, parseListing(html, url) }.
     Start with generic extract() and add site-specific CSS selectors for
     title, price, currency, beds, baths, area, location, agent, images, listing URL.
   - lib/scrapers/registry.ts: exports the adapters and a runSite(slug) / runAll() API.
2. Types and validation
   - A Listing type with a zod schema: id (hash of canonical URL), source, url, title,
     price, currency, beds, baths, area_sqft, location, images[], description,
     scrapedAt. Reject or null-out values that fail validation, never crash the run.
3. Where scraping runs
   - Server-side only. Never in client components or the Edge runtime (use
     `export const runtime = 'nodejs'`).
   - If deploying to Vercel: do not run Playwright inside serverless functions. Put the
     runner in scripts/scrape.ts (run by a GitHub Actions cron or a separate worker),
     and have it write to the database. HTTP-only adapters may also run from a
     protected route handler.
   - Add app/api/scrape/route.ts (POST) that triggers runSite(), protected by a
     CRON_SECRET bearer header, with maxDuration set.
4. Storage
   - Use the project's existing database. If there is none, ask me which to use
     (Postgres via Prisma or Drizzle is my default). Upsert by listing id, keep
     first_seen / last_seen, and mark listings not seen for 14 days as inactive.
5. Reading data
   - app/api/listings/route.ts (GET): filters by source, country, min/max price, beds;
     pagination; returns JSON.
   - A simple /listings page (server component) that lists results with the project's
     existing design system and styling.
6. Compliance (non-negotiable)
   - robots.txt checking is OFF by default (my decision). Keep it as an opt-in config
     flag `respectRobots` (default false). Keep per-host rate limiting, default delay 2s.
   - If a site returns 401/403, record the error and stop for that site. Do NOT add
     proxy rotation, fingerprint spoofing, captcha solving or any other evasion.
   - A clear user-agent string with a contact URL from an env var SCRAPER_CONTACT_URL.
   - Per-site `enabled` flag so I can switch a source off instantly.
7. Quality
   - Unit tests (vitest or the project's runner) using saved HTML fixtures in
     lib/scrapers/__fixtures__/ for extract() and each site adapter. No network in tests.
   - Add npm scripts: scrape:all, scrape:site -- <slug>, scrape:test.
   - Document env vars in .env.example and add a short docs/scrapers.md.
8. Delivery
   - Work on a new branch, commit in small steps, run lint + typecheck + tests, and
     show me the results. Do not open a PR unless I ask.

Start with the core + two adapters (findyway and aqarcity), prove they work end to end,
then add the rest.
```
