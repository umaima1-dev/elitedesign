#!/usr/bin/env node
// Polite real-estate site scraper (Node 20+). Mirrors python/scraper.py.
//   node scraper.mjs --sites all --max-listings 5 --out out.jsonl
//   node scraper.mjs --sites 8,9,27 --delay 3
import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const UA = 'Mozilla/5.0 (compatible; ListingResearchBot/1.0; +contact-owner)';
const SITES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'sites.json');
const LISTING_HINT = /(propert|listing|for-sale|for-rent|to-rent|buy\/|rent\/|detail|\/ad\/|\/deal|homes?\/|\/p\/|\/lot|\/opportunit)/i;
const SKIP = /\.(jpe?g|png|gif|svg|webp|css|js|pdf|ico)(\?|$)|login|signin|signup|register|cart|privacy|terms|mailto:|tel:|javascript:/i;
const PRICE = /(?:AED|SAR|SR|QAR|QR|USD|AUD|GBP|EUR|[$£€])\s?\d[\d,.]*\s?(?:[kKmM]|million)?|\d[\d,.]*\s?(?:AED|SAR|QAR)/gi;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function extract(html, url) {
  const $ = cheerio.load(html);
  const meta = (sel) => $(sel).attr('content');
  const jsonld = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try { const d = JSON.parse($(el).text()); jsonld.push(...(Array.isArray(d) ? d : [d])); } catch {}
  });
  const og = {};
  $('meta[property^="og:"]').each((_, el) => { og[$(el).attr('property').slice(3)] = $(el).attr('content'); });
  const host = new URL(url).host, seen = new Set(), links = [];
  $('a[href]').each((_, el) => {
    let u; try { u = new URL($(el).attr('href'), url); } catch { return; }
    u.hash = ''; const href = u.href;
    if (u.host !== host || seen.has(href) || SKIP.test(href) || href.replace(/\/$/, '') === url.replace(/\/$/, '')) return;
    if (LISTING_HINT.test(u.pathname) && (u.pathname.replace(/^\/|\/$/g, '').match(/\//g) || []).length >= 1) {
      seen.add(href); links.push({ url: href, text: $(el).text().replace(/\s+/g, ' ').trim().slice(0, 140) });
    }
  });
  const text = $('body').text().replace(/\s+/g, ' ');
  return {
    url,
    title: $('title').first().text().trim() || null,
    description: meta('meta[name="description"]') || og.description || null,
    canonical: $('link[rel="canonical"]').attr('href') || null,
    h1: $('h1').slice(0, 3).map((_, e) => $(e).text().trim()).get(),
    og, jsonld,
    prices: [...new Set(text.match(PRICE) || [])].slice(0, 15),
    listing_links: links.slice(0, 200),
  };
}

class Fetcher {
  constructor(delay, useBrowser, respectRobots = false) { this.respectRobots = respectRobots; this.delay = delay * 1000; this.last = {}; this.robots = {}; this.useBrowser = useBrowser; this.browser = null; }
  async init() {
    if (!this.useBrowser) return;
    try { const { chromium } = await import('playwright'); this.browser = await chromium.launch(); }
    catch (e) { console.error(`[warn] playwright unavailable (${e.message.split('\n')[0]}); using HTTP only`); }
  }
  async allowed(url) {
    if (!this.respectRobots) return true;
    const { origin } = new URL(url);
    if (!this.robots[origin]) {
      let body = '';
      try { const r = await fetch(origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) }); if (r.ok) body = await r.text(); } catch {}
      this.robots[origin] = robotsParser(origin + '/robots.txt', body);
    }
    return this.robots[origin].isAllowed(url, UA) !== false;
  }
  async get(url, mode = 'http', retries = 3) {
    if (!(await this.allowed(url))) return [null, 'blocked_by_robots'];
    const host = new URL(url).host; let err = 'failed';
    for (let i = 0; i < retries; i++) {
      const gap = this.delay - (Date.now() - (this.last[host] || 0));
      if (gap > 0) await sleep(gap + Math.random() * 500);
      this.last[host] = Date.now();
      try {
        if (mode === 'browser' && this.browser) {
          const pg = await this.browser.newPage({ userAgent: UA });
          try { await pg.goto(url, { waitUntil: 'networkidle', timeout: 45000 }); return [await pg.content(), null]; }
          finally { await pg.close(); }
        }
        const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(25000) });
        if (r.status === 429 || r.status === 503) { err = `http_${r.status}`; await sleep(2 ** (i + 2) * 1000); continue; }
        if (r.status >= 400) return [null, `http_${r.status}`]; // 401/403 = access denied; we do not try to evade
        return [await r.text(), null];
      } catch (e) { err = e.name; await sleep(2 ** i * 1000); }
    }
    return [null, err];
  }
  async close() { if (this.browser) await this.browser.close(); }
}

export async function sitemapLinks(f, base, limit = 50) {
  const locs = (x) => [...(x || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  let [xml] = await f.get(base.replace(/\/$/, '') + '/sitemap.xml');
  if (!xml) return [];
  let l = locs(xml);
  if (xml.includes('<sitemapindex') && l.length) { [xml] = await f.get(l[0]); l = locs(xml); }
  const host = new URL(base).host, same = l.filter((u) => { try { return new URL(u).host === host; } catch { return false; } });
  const hits = same.filter((u) => LISTING_HINT.test(new URL(u).pathname) && !SKIP.test(u));
  return (hits.length ? hits : same).slice(0, limit).map((u) => ({ url: u, text: '' }));
}

function parseArgs(argv) {
  const a = { sites: 'all', 'max-listings': 3, delay: 2, out: 'results_node.jsonl' };
  for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1];
  return a;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let sites = JSON.parse(readFileSync(SITES, 'utf8'));
  if (args.sites === 'shortlist') sites = sites.filter((s) => s.tier === 'A');
  else if (args.sites !== 'all') { const want = new Set(args.sites.split(',').map((s) => s.trim())); sites = sites.filter((s) => want.has(String(s.id)) || want.has(s.slug)); }
  const f = new Fetcher(Number(args.delay), sites.some((s) => s.mode === 'browser'), args['respect-robots'] === 'true'); await f.init();
  try {
    for (const s of sites) {
      const [html, err] = await f.get(s.url, s.mode);
      const rec = { site: s.slug, site_id: s.id, country: s.country, ts: Date.now() / 1000 };
      if (err || !html) { rec.error = err; console.log(`[${String(s.id).padStart(2)}] ${s.name}: ${err}`); }
      else {
        let page = extract(html, s.url);
        if (!page.listing_links.length && s.mode === 'http' && f.browser) { const [h3] = await f.get(s.url, 'browser'); if (h3) page = extract(h3, s.url); }
        if (!page.listing_links.length) page.listing_links = await sitemapLinks(f, s.url);
        const { listing_links, ...rest } = page;
        rec.page = rest; rec.listings = [];
        for (const l of listing_links.slice(0, Number(args['max-listings']))) {
          const [h2, e2] = await f.get(l.url, s.mode);
          rec.listings.push(h2 ? { ...extract(h2, l.url), link_text: l.text } : { url: l.url, error: e2 });
        }
        console.log(`[${String(s.id).padStart(2)}] ${s.name}: ok, ${listing_links.length} candidate links, ${rec.listings.length} fetched`);
      }
      appendFileSync(args.out, JSON.stringify(rec) + '\n');
    }
  } finally { await f.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
