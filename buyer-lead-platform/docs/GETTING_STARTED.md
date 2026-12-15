# Getting started (VS Code + Claude Code)

## 1. Open and install
```bash
unzip buyer-lead-platform.zip && cd buyer-lead-platform
npm install
cp .env.example .env.local
code .
```
Install the **Claude Code** extension in VS Code, open the folder, and Claude will read `CLAUDE.md` automatically.

## 2. Supabase (free tier)
1. Create a project at supabase.com.
2. SQL Editor: run `supabase/migrations/001_init.sql`, then `002_signals.sql`, then `003_listings.sql`.
3. Put `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (and the two `NEXT_PUBLIC_*` values) in `.env.local`.
4. Set `CRON_SECRET` and `HASH_SALT` to long random strings.

## 3. Provider keys (all optional, free tiers)
`TAVILY_API_KEY`, `EXA_API_KEY`, `APIFY_API_TOKEN` (search chain in that order), `GEMINI_API_KEY`, `GROQ_API_KEY` (classifier; falls back to rules). Monthly caps are env-configurable.

## 4. Run
```bash
npm run dev          # http://localhost:3000
npm test             # 91 tests
npm run typecheck
```

## 5. Try the listing scrapers
```bash
npm run scrape:site -- --list                 # which sites are on/off
npm run scrape:site -- --site findyway --dry  # in-memory, nothing saved
npm run scrape:all                            # saves to Supabase
```
Set `SCRAPER_CONTACT_URL` (a page that says who you are) before scraping. See `scrapers.md`.

## 6. Deploy on Vercel
Import the GitHub repo, set the same env vars, deploy. Add the same secrets in GitHub → Settings → Secrets for `.github/workflows/pipeline.yml` (lead pipeline) and `scrape.yml` (daily listing scrape). Both call the app with `Authorization: Bearer $CRON_SECRET`.

## 7. Suggested first prompts for Claude Code
- "Run `npm run scrape:site -- --site findyway --dry`, show the output, and tighten the adapter using the real HTML."
- "Add a site-specific `refine` for aqarcity using the HTML I saved in `__fixtures__/`."
- "Add a Playwright runner in GitHub Actions for the Tier-B sites and enable them."
- "Add `/buy?src=` tracking and a landing page variant per source."
- "Write the privacy notice and consent text for review."

## 8. What each part is for
| Area | Purpose |
|---|---|
| `/` leads, `/buy` | Staff dashboard; opt-in buyer form |
| `/signals` | Anonymous public demand signals (not leads) |
| `/listings` | Scraped property inventory (not leads) |
| `/api/pipeline` | Cron: collect → classify → score → dedupe |
| `/api/scrape` | Cron: run listing scrapers |
| `/api/export` | Excel export of qualified leads |
