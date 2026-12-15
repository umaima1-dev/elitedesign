#!/usr/bin/env python3
"""Polite real-estate site scraper (Python).

Fetches each site's landing page, extracts structured data (JSON-LD, OpenGraph,
meta, prices) and follows up to N listing-looking links.  Respects robots.txt,
rate-limits per host, retries with backoff.  Sites marked mode=browser in
sites.json are rendered with Playwright when installed.

  python scraper.py --sites all --max-listings 5 --out out.jsonl
  python scraper.py --sites 8,9,27 --delay 3
"""
import argparse, json, re, sys, time, random
from pathlib import Path
from urllib.parse import urljoin, urlparse, urldefrag
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

UA = "Mozilla/5.0 (compatible; ListingResearchBot/1.0; +contact-owner)"
SITES = Path(__file__).resolve().parent.parent / "sites.json"
LISTING_HINT = re.compile(r"(propert|listing|for-sale|for-rent|to-rent|buy/|rent/|detail|/ad/|/deal|homes?/|/p/|/lot|/opportunit)", re.I)
SKIP = re.compile(r"\.(jpe?g|png|gif|svg|webp|css|js|pdf|ico)(\?|$)|login|signin|signup|register|cart|privacy|terms|mailto:|tel:|javascript:", re.I)
PRICE = re.compile(r"(?:AED|SAR|SR|QAR|QR|USD|AUD|GBP|EUR|[$£€])\s?[\d][\d,\.]*\s?(?:[kKmM]|million)?|[\d][\d,\.]*\s?(?:AED|SAR|QAR)", re.I)


def extract(html: str, url: str) -> dict:
    soup = BeautifulSoup(html, "lxml")
    meta = lambda **a: (soup.find("meta", attrs=a) or {}).get("content")
    jsonld = []
    for s in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(s.string or "")
            jsonld.extend(data if isinstance(data, list) else [data])
        except (ValueError, TypeError):
            pass
    og = {m["property"][3:]: m.get("content") for m in soup.find_all("meta", property=re.compile("^og:")) if m.get("property")}
    canon = soup.find("link", rel="canonical")
    host = urlparse(url).netloc
    links, seen = [], set()
    for a in soup.find_all("a", href=True):
        href = urldefrag(urljoin(url, a["href"]))[0]
        p = urlparse(href)
        if p.netloc != host or href in seen or SKIP.search(href) or href.rstrip("/") == url.rstrip("/"):
            continue
        if LISTING_HINT.search(p.path) and p.path.strip("/").count("/") >= 1:
            seen.add(href)
            links.append({"url": href, "text": " ".join(a.get_text().split())[:140]})
    text = soup.get_text(" ", strip=True)
    return {
        "url": url,
        "title": soup.title.get_text(strip=True) if soup.title else None,
        "description": meta(name="description") or og.get("description"),
        "canonical": canon.get("href") if canon else None,
        "h1": [h.get_text(" ", strip=True) for h in soup.find_all("h1")][:3],
        "og": og,
        "jsonld": jsonld,
        "prices": list(dict.fromkeys(PRICE.findall(text)))[:15],
        "listing_links": links[:200],
    }


class Fetcher:
    def __init__(self, delay: float, use_browser: bool, respect_robots: bool = False):
        self.delay, self.last, self.robots, self.respect_robots = delay, {}, {}, respect_robots
        self.sess = requests.Session()
        self.sess.headers.update({"User-Agent": UA, "Accept-Language": "en"})
        self.pw = self.browser = None
        if use_browser:
            try:
                from playwright.sync_api import sync_playwright
                self.pw = sync_playwright().start()
                self.browser = self.pw.chromium.launch()
            except Exception as e:  # noqa
                print(f"[warn] playwright unavailable ({e}); using HTTP only", file=sys.stderr)

    def allowed(self, url):
        if not self.respect_robots:
            return True
        p = urlparse(url); base = f"{p.scheme}://{p.netloc}"
        if base not in self.robots:
            rp = RobotFileParser()
            try:
                r = self.sess.get(base + "/robots.txt", timeout=15)
                rp.parse(r.text.splitlines() if r.status_code == 200 else [])
            except requests.RequestException:
                rp.parse([])
            self.robots[base] = rp
        return self.robots[base].can_fetch(UA, url)

    def _wait(self, host):
        gap = self.delay - (time.time() - self.last.get(host, 0))
        if gap > 0:
            time.sleep(gap + random.uniform(0, 0.5))
        self.last[host] = time.time()

    def get(self, url, mode="http", retries=3):
        if not self.allowed(url):
            return None, "blocked_by_robots"
        host = urlparse(url).netloc
        err = "failed"
        for i in range(retries):
            self._wait(host)
            try:
                if mode == "browser" and self.browser:
                    pg = self.browser.new_page(user_agent=UA)
                    try:
                        pg.goto(url, wait_until="networkidle", timeout=45000)
                        return pg.content(), None
                    finally:
                        pg.close()
                r = self.sess.get(url, timeout=25)
                if r.status_code in (429, 503):
                    err = f"http_{r.status_code}"; time.sleep(2 ** (i + 2)); continue
                if r.status_code >= 400:
                    return None, f"http_{r.status_code}"  # 401/403 = access denied; we do not try to evade
                return r.text, None
            except Exception as e:  # noqa
                err = type(e).__name__
                time.sleep(2 ** i)
        return None, err

    def close(self):
        if self.browser: self.browser.close()
        if self.pw: self.pw.stop()


def sitemap_links(f, base, limit=50):
    """Fallback discovery via sitemap.xml (follows the first child of a sitemap index)."""
    xml, err = f.get(base.rstrip("/") + "/sitemap.xml")
    if not xml:
        return []
    locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml)
    if "<sitemapindex" in xml and locs:
        xml, err = f.get(locs[0])
        locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml or "")
    host = urlparse(base).netloc
    hits = [u for u in locs if urlparse(u).netloc == host and LISTING_HINT.search(urlparse(u).path) and not SKIP.search(u)]
    return [{"url": u, "text": ""} for u in (hits or [u for u in locs if urlparse(u).netloc == host])[:limit]]


def run(args):
    sites = json.loads(SITES.read_text())
    if args.sites == "shortlist":
        sites = [s for s in sites if s.get("tier") == "A"]
    elif args.sites != "all":
        want = {s.strip() for s in args.sites.split(",")}
        sites = [s for s in sites if str(s["id"]) in want or s["slug"] in want]
    f = Fetcher(args.delay, any(s["mode"] == "browser" for s in sites), args.respect_robots)
    out = open(args.out, "a", encoding="utf-8")
    try:
        for s in sites:
            html, err = f.get(s["url"], s["mode"])
            rec = {"site": s["slug"], "site_id": s["id"], "country": s["country"], "ts": time.time()}
            if err or html is None:
                rec["error"] = err
                print(f"[{s['id']:>2}] {s['name']}: {err}")
            else:
                page = extract(html, s["url"])
                if not page["listing_links"] and s["mode"] == "http" and f.browser:
                    h3, _ = f.get(s["url"], "browser")  # JS-rendered? retry in a real browser
                    if h3:
                        page = extract(h3, s["url"])
                if not page["listing_links"]:
                    page["listing_links"] = sitemap_links(f, s["url"])
                rec["page"] = {k: v for k, v in page.items() if k != "listing_links"}
                rec["listings"] = []
                for l in page["listing_links"][: args.max_listings]:
                    h2, e2 = f.get(l["url"], s["mode"])
                    rec["listings"].append(extract(h2, l["url"]) | {"link_text": l["text"]} if h2 else {"url": l["url"], "error": e2})
                print(f"[{s['id']:>2}] {s['name']}: ok, {len(page['listing_links'])} candidate links, {len(rec['listings'])} fetched")
            out.write(json.dumps(rec, ensure_ascii=False) + "\n"); out.flush()
    finally:
        f.close(); out.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sites", default="all", help="'all', 'shortlist' (tier A), or comma list of ids/slugs")
    ap.add_argument("--max-listings", type=int, default=3)
    ap.add_argument("--delay", type=float, default=2.0, help="seconds between requests per host")
    ap.add_argument("--respect-robots", action="store_true", help="check robots.txt (off by default)")
    ap.add_argument("--out", default="results_python.jsonl")
    run(ap.parse_args())
