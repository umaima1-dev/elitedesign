# Buyer Lead Platform

Collects public property-buyer enquiries (UAE, GCC, UK, US, Australia, cross-border), turns each into a scored
lead, and delivers approved leads as CSV or Excel. Built from `Buyer_Lead_Project_Scope.pdf`.

**Stack (all free tiers):** Next.js on Vercel · Supabase (Postgres + Auth) · GitHub Actions (schedule) ·
Tavily → Exa → Apify (search fallbacks) · Gemini → Groq → built-in rules (classification).

## How a lead is made

```
approved sources + targets ─► search (Tavily → Exa → Apify, monthly caps) ─► keep only approved-domain hits
  ─► filter (agents, renters, spam) ─► AI classify (masked text only: Gemini → Groq → rules)
  ─► read contact from the buyer's own post ─► phone check (libphonenumber) ─► duplicates (30 days)
  ─► market/region check ─► score 0-100 ─► Qualified ≥70 · Review 50-69 · Rejected <50
  ─► staff approve/reject ─► export CSV/Excel (approved only, never twice)
```
Buyer form (`/buy`, with consent) and CSV/Excel import (`/import`) enter the same pipeline at the checks.

## Set up (about 20 minutes)

1. **Supabase:** create a project, open *SQL editor*, run `supabase/migrations/001_init.sql`.
   Create staff users in *Authentication → Users*, then make them staff:
   ```sql
   insert into staff (user_id, email, role) select id, email, 'admin' from auth.users where email = 'you@company.com';
   ```
   (`admin` can approve sources, edit targets; `reviewer` can review, import, export.)
2. **Keys (all free):** Tavily (1,000 searches/month, no card), Exa ($10 credit/month), Apify (monthly free credit),
   Gemini API key (AI Studio), Groq API key. Generate `CRON_SECRET` and `HASH_SALT` with `openssl rand -hex 32`.
   Every key is optional: with none, collection is off and the built-in rules still process imports and form leads.
3. **Vercel:** import the repo, set **Root Directory** to this folder, add the variables from `.env.example`
   (Production), deploy. Check `https://YOUR-APP.vercel.app/api/health`.
4. **GitHub Actions:** copy `.github/workflows/pipeline.yml` to the repo root `.github/workflows/`, then add the
   variable `APP_URL` (your Vercel URL) and the secret `CRON_SECRET`. It runs every 2 hours.
5. **Sign in**, open **Sources**, add the platforms the client wants covered, and approve each one *after* its
   terms have been reviewed. **Nothing is collected until a source is approved.**

## Free-tier budget

Each run uses `MAX_QUERIES_PER_RUN` (default 3) searches; 12 runs a day is about 1,080 a month. Tavily is capped at
900 (`TAVILY_MONTHLY_CAP`), then Exa (2,000), then Apify (20 runs). Usage is counted in the database. Raise or
lower the caps and the run size to match the plans you actually have.

## Built-in safeguards (scope sections 6, 8, 9, 14)

- Collection only from **approved sources**; results from any other site are discarded even if a provider returns them.
- Contact details are read locally; **only masked text is sent to Gemini/Groq** (phones, emails, links, handles, intro names).
- Duplicate removal: same phone/email within 30 days (hashed) or near-identical text. Invalid numbers are rejected.
  Out-of-region leads go to Review, never discarded.
- Contacts are masked in the dashboard; **Reveal** is logged. Logins, approvals, imports and exports are in `audit_log`.
- Exports: approved leads only, UTF-8 + CRLF for Excel, spreadsheet-formula guard, each lead exported once.
- Removal requests: leads are anonymised and the contact is blocked from coming back. Processed raw posts are emptied.
- RLS is on for every table with no policies: the browser can never read data directly, only through the API.

## Commands

```bash
npm install
npm test          # 40 tests: rules, masking, phones, scoring, dedupe, providers, chain, pipeline, export
npm run typecheck
npm run dev
```

## What is not verified yet

- Live calls to Supabase, Tavily, Exa, Apify, Gemini and Groq were **not** run (no network in the build environment).
  Request and response shapes are covered by mocked tests and follow each provider's public docs, but run one
  real pipeline with a test source before relying on it. Model names (`GEMINI_MODEL`, `GROQ_MODEL`) and the Apify
  actor (`apify/google-search-scraper`) can change; they are configurable or one line to edit.
- Legal items still open (scope section 13): consent wording (`src/lib/consent.ts` is a draft), privacy notice,
  retention period, and each source's terms. The scope's section 11 was missing from the PDF.
- Vercel Hobby is for non-commercial use and Supabase free projects can pause when idle: move both to paid plans
  before real client traffic, as the scope already warns.
