# Listing scrapers (Python + Node.js)

Same behaviour in both languages, driven by `sites.json` (45 sites: id, slug, country, `mode`, notes).

```bash
# Python
pip install -r python/requirements.txt
python python/scraper.py --sites shortlist --max-listings 3 --delay 2 --out results.jsonl   # or: all | 3,6,10

# Node 20+
cd node && npm install
node scraper.mjs --sites 8,9,zoopla --max-listings 3 --out results.jsonl
```

For each site: fetch the landing page, extract title / description / canonical / h1 / OpenGraph / JSON-LD / prices,
find listing-looking links, fetch the first N, write one JSON line per site.

- `mode: http` — plain request. `mode: browser` — Playwright render (JS-heavy sites). Install with `pip install playwright && playwright install chromium` (or `npm i playwright`).
- robots.txt is NOT checked by default; add `--respect-robots` (Python) or `--respect-robots true` (Node) to enable. Rate-limits per host, retries 429/503 with backoff.
- 401/403 responses are recorded as errors. There is no proxy rotation or fingerprint spoofing.
- Many of these sites (Zillow, Rightmove, Zoopla, Realtor.com, realestate.com.au, Craigslist, Bayut, Property Finder) forbid scraping in their ToS.
  Use their official APIs or licensed feeds there (see `notes` in `sites.json`). Reddit: use the official API.
- Extraction is generic. Once a site is confirmed working, add CSS selectors per site for exact fields (beds, area, agent).

Tests: `python python/test_scraper.py` · `cd node && npm test`
