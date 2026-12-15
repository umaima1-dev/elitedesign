# CLAUDE.md: project guide for Claude Code

Brand: **AI Savvy Founders**. Never write "AI Savvy CEO". Avoid the phrase "most people" in any copy.

## What this is
Next.js 16 (App Router) + React 19 + TypeScript + Supabase + Vitest. Two separate systems:
1. **Buyer lead pipeline**: finds individuals who want to BUY property (UAE, GCC, UK, US, Australia), classifies, scores, dedupes, exports to Excel.
2. **Listing scrapers**: collect public property *inventory* (sellers/agents). Listings are NOT buyer leads and must never feed the lead pipeline.

Plus a **demand-signals connector** (anonymous public buyer requirements, no personal data).

## Commands
- `npm install`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`
- `npm run scrape:site -- --list` | `-- --site findyway --dry` | `npm run scrape:all`

## Layout
- `src/lib/pipeline/`: collect, ingest, rules/llm classifier, score, dedupe, mask (PII), run
- `src/lib/search/`: Tavily → Exa → Apify fallback chain with monthly caps
- `src/lib/connectors/`: polite client, PropertyConnect connector, `NEVER_AUTOMATE` blocklist
- `src/lib/scrapers/`: `core/` (fetcher, extract, sitemap, url), `sites/` (one adapter per site), `registry.ts`, `runner.ts`
- `src/lib/store/`: `Store` interface, `MemoryStore` (tests), `SupabaseStore`
- `src/app/api/*`, `src/app/*`: routes and pages; `supabase/migrations/001-003`
- `test/`: Vitest; scraper fixtures in `src/lib/scrapers/__fixtures__/`

## Rules to keep
- Scrapers: 2 s per-host delay, backoff on 429/503, STOP on 401/403, no proxy rotation/UA spoofing/evasion, https only, same-site redirects, honest UA with `SCRAPER_CONTACT_URL`, per-site `enabled`.
- robots.txt checking is OFF by default (owner's decision, permission confirmed per site). Opt-in: `SCRAPER_RESPECT_ROBOTS=true`.
- Mask phone/email in scraped listing text (`maskPII`). Never commit lead spreadsheets, `.env*`, or personal data.
- Service-role key is server-side only. RLS is on with no policies.
- Cron/API write routes require `CRON_SECRET` bearer. Staff routes need auth.
- Do not open PRs unless asked. Tests + `tsc --noEmit` must pass before commit.

## Known gaps (good next tasks)
1. Adapters are generic (JSON-LD/meta/text). Save a real HTML page per site into `__fixtures__/` and add site-specific selectors via `refine` in `sites/<slug>.ts`.
2. Tier-B sites (property-finder-uae/qatar, gumtree-uk, rightmove) are `mode: "browser"` and disabled; need Playwright in GitHub Actions (not Vercel).
3. Live scrapes, Supabase and provider calls were never run from the build sandbox.
4. Consent wording, privacy notice and retention policy are drafts (needs legal review).
5. Country codes: `shortlist.json` uses UK/AE for Aqarcity; code uses GB and SA. Confirm.
