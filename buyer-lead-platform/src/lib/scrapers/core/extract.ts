import type { ListingFields } from "../types";
import { sameSite } from "./url";

type Json = Record<string, unknown>;

export function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

export function textOf(html: string): string {
  return decodeEntities(
    html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ").trim();
}

export function jsonLd(html: string): Json[] {
  const out: Json[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      out.push(v as Json);
      const g = (v as Json)["@graph"];
      if (g) walk(g);
    }
  };
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* malformed block: ignore */ }
  }
  return out;
}

export function metaTags(html: string): Record<string, string> {
  const res: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const key = tag.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const val = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (key && val !== undefined && !(key in res)) res[key] = decodeEntities(val).trim();
  }
  return res;
}

const CUR: Array<[RegExp, string | null]> = [
  [/^(aed|dhs?|dirhams?|د\.?إ|درهم)$/i, "AED"],
  [/^(sar|sr|ر\.?س)$/i, "SAR"],
  [/^(qar|qr)$/i, "QAR"],
  [/^(usd|us\$)$/i, "USD"],
  [/^(gbp|£)$/i, "GBP"],
  [/^(eur|€)$/i, "EUR"],
  [/^(aud|a\$)$/i, "AUD"],
  [/^(\$)$/, null], // ambiguous: adapter default
  [/^(ريال)$/, null],
];
const CUR_TOKEN = "(?:AED|DHS?|SAR|SR|QAR|QR|USD|US\\$|GBP|EUR|AUD|A\\$|£|€|\\$|د\\.?إ|درهم|ر\\.?س|ريال)";

function curCode(tok: string, fallback?: string): string | null {
  for (const [re, code] of CUR) if (re.test(tok.trim())) return code ?? fallback ?? null;
  return /^[A-Z]{3}$/.test(tok.trim().toUpperCase()) ? tok.trim().toUpperCase() : null;
}

function toNumber(s: string, mult?: string): number | null {
  let n = parseFloat(s.replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const m = (mult || "").toLowerCase();
  if (m === "k" || m === "thousand") n *= 1e3;
  else if (m === "m" || m === "million") n *= 1e6;
  return n;
}

export function parsePrice(text: string, fallbackCurrency?: string): { price: number; currency: string | null } | null {
  const a = text.match(new RegExp(`(${CUR_TOKEN})\\s*([\\d][\\d,]*(?:\\.\\d+)?)\\s*(k|m|million|thousand)?\\b`, "i"));
  const b = text.match(new RegExp(`([\\d][\\d,]*(?:\\.\\d+)?)\\s*(k|m|million|thousand)?\\s*(${CUR_TOKEN})(?![A-Za-z])`, "i"));
  const hit = a ?? b;
  if (!hit) return null;
  const [tok, num, mult] = a ? [a[1], a[2], a[3]] : [b![3], b![1], b![2]];
  const price = toNumber(num, mult);
  if (!price || price <= 0) return null;
  return { price, currency: curCode(tok, fallbackCurrency) };
}

export function parseSpecs(text: string): { beds: number | null; baths: number | null; area_sqft: number | null } {
  const bedM = text.match(/(\d{1,2})\s*\+?\s*(?:bed(?:room)?s?\b|br\b|bhk\b|beds\b|غرف(?:ة|ه)?(?:\s*نوم)?)/i) ?? text.match(/(?:غرف|غرفة)\s*:?\s*(\d{1,2})/);
  const bathM = text.match(/(\d{1,2})\s*(?:bath(?:room)?s?\b|دورات?\s*مياه|حمام)/i);
  const areaM = text.match(/([\d][\d,]*(?:\.\d+)?)\s*(sq\.?\s?ft|sqft|square\s*feet|sq\.?\s?m|sqm|m²|m2|م²|متر)/i);
  let beds = bedM ? Number(bedM[1]) : /\bstudio\b/i.test(text) ? 0 : null;
  if (beds !== null && (beds < 0 || beds > 30)) beds = null;
  let baths = bathM ? Number(bathM[1]) : null;
  if (baths !== null && baths > 30) baths = null;
  let area: number | null = null;
  if (areaM) {
    const v = toNumber(areaM[1]);
    const sqm = /m|م|متر/i.test(areaM[2]) && !/ft|feet/i.test(areaM[2]);
    if (v) area = Math.round(sqm ? v * 10.7639 : v);
    if (area !== null && (area < 20 || area > 2_000_000)) area = null;
  }
  return { beds, baths, area_sqft: area };
}

const LISTING_TYPES = /(Product|Offer|RealEstateListing|Residence|Apartment|House|SingleFamilyResidence|Accommodation|Place|LodgingBusiness|Offer)/i;

function pickType(o: Json): boolean {
  const t = o["@type"];
  return (Array.isArray(t) ? t : [t]).some((x) => typeof x === "string" && LISTING_TYPES.test(x));
}

function str(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  return null;
}
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
}
function firstOf<T>(v: T | T[] | undefined): T | undefined {
  return Array.isArray(v) ? v[0] : v;
}
function absUrl(u: unknown, base: string): string | null {
  const s = typeof u === "string" ? u : u && typeof u === "object" ? str((u as Json).url) : null;
  if (!s || /\s/.test(s.trim())) return null;
  try {
    const x = new URL(s.trim(), base);
    return x.protocol === "http:" || x.protocol === "https:" ? x.toString() : null;
  } catch { return null; }
}

export interface Extracted extends ListingFields {
  isListing: boolean;
}

/** Generic extractor: JSON-LD first, then OpenGraph/meta, then visible text. */
export function extract(html: string, pageUrl: string, opts: { currency?: string } = {}): Extracted {
  const ld = jsonLd(html);
  const meta = metaTags(html);
  const main = ld.find(pickType) ?? null;
  const offer = (firstOf(main?.offers as Json | Json[] | undefined) as Json | undefined) ?? (main && "price" in main ? main : undefined);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = str(main?.name) ?? meta["og:title"] ?? (h1 ? textOf(h1) : null) ?? (titleTag ? textOf(titleTag) : null) ?? "";
  const description = str(main?.description) ?? meta["og:description"] ?? meta["description"] ?? null;
  const body = textOf(html).slice(0, 6000);
  const haystack = `${title}. ${description ?? ""}. ${body}`;

  let price: number | null = num(offer?.price) ?? num(meta["product:price:amount"]) ?? num(meta["og:price:amount"]);
  let currency: string | null = str(offer?.priceCurrency) ?? meta["product:price:currency"] ?? meta["og:price:currency"] ?? null;
  if (price === null) {
    const p = parsePrice(`${title}. ${description ?? ""}`, opts.currency) ?? parsePrice(body, opts.currency);
    if (p) { price = p.price; currency = currency ?? p.currency; }
  }
  if (currency) currency = currency.toUpperCase();
  if (!currency && price !== null) currency = opts.currency ?? null;

  const specs = parseSpecs(haystack);
  const beds = num(main?.numberOfBedrooms) ?? num(main?.numberOfRooms) ?? specs.beds;
  const baths = num(main?.numberOfBathroomsTotal) ?? num(main?.numberOfFullBathrooms) ?? specs.baths;
  let area = specs.area_sqft;
  const fs = main?.floorSize as Json | undefined;
  if (fs && num(fs.value)) {
    const unit = String(fs.unitCode ?? fs.unitText ?? "").toLowerCase();
    area = Math.round(/mtk|m2|m²|sqm|square met/.test(unit) ? num(fs.value)! * 10.7639 : num(fs.value)!);
  }

  const addr = main?.address as Json | string | undefined;
  const location =
    (typeof addr === "string" ? addr : addr ? [addr.streetAddress, addr.addressLocality, addr.addressRegion].map(str).filter(Boolean).join(", ") : null) ||
    meta["og:locality"] || meta["place:location"] || null;

  const imgs = new Set<string>();
  const addImg = (v: unknown) => {
    for (const x of Array.isArray(v) ? v : [v]) { const u = absUrl(x, pageUrl); if (u) imgs.add(u); }
  };
  addImg(main?.image);
  addImg(meta["og:image"]);
  const images = [...imgs].slice(0, 8);

  const isListing = !!title && (price !== null || beds !== null || area !== null || !!main);
  return {
    title: title.slice(0, 300),
    description: description ? description.slice(0, 4000) : null,
    price: price !== null && price > 0 ? price : null,
    currency,
    beds: beds !== null && Number.isInteger(beds) ? beds : null,
    baths: baths !== null && Number.isInteger(baths) ? baths : null,
    area_sqft: area,
    location: location ? location.slice(0, 200) : null,
    images,
    isListing,
  };
}

/** Ported from the prototype scraper.mjs */
export const LISTING_HINT = /(propert|listing|for-sale|for-rent|to-rent|buy\/|rent\/|detail|\/ad\/|\/deal|homes?\/|\/p\/|\/lot|\/opportunit)/i;
export const SKIP = /\.(jpe?g|png|gif|svg|webp|css|js|pdf|ico)(\?|$)|login|signin|signup|register|cart|privacy|terms|mailto:|tel:|javascript:/i;

/** Same-site links on a page that look like listing detail pages (at least one path segment below the section). */
export function listingLinks(html: string, baseUrl: string, pattern: RegExp = LISTING_HINT, max = 60): string[] {
  const out = new Set<string>();
  const here = baseUrl.replace(/\/$/, "");
  for (const m of html.matchAll(/<a\s+[^>]*href\s*=\s*["']([^"'#]+)["']/gi)) {
    let u: URL;
    try { u = new URL(decodeEntities(m[1]), baseUrl); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || !sameSite(u.toString(), baseUrl)) continue;
    const abs = u.toString();
    if (SKIP.test(abs) || abs.replace(/\/$/, "") === here) continue;
    const depth = (u.pathname.replace(/^\/|\/$/g, "").match(/\//g) || []).length;
    // detail pages are normally nested (/property/for-sale/villa-1); flat ones need a numeric id (/property/32067)
    if (!pattern.test(u.pathname) || !(depth >= 1 || /\d{3,}/.test(u.pathname))) continue;
    out.add(abs);
    if (out.size >= max) break;
  }
  return [...out];
}

export function sitemapLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decodeEntities(m[1]));
}
