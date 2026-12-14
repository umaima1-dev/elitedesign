import { parseBudget } from "../pipeline/rules";
import type { NewSignal } from "../types";

export const DOMAIN = "propertyconnect.ae";
export const INDEX_URL = "https://propertyconnect.ae/requirements";

/** Detail page links found on the public requirements index. */
export function requirementLinks(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href=["']((?:https:\/\/(?:www\.)?propertyconnect\.ae)?\/requirements\/[a-z0-9][a-z0-9-]*)["']/gi)) {
    out.add(m[1].startsWith("http") ? m[1].replace("://www.", "://") : `https://${DOMAIN}${m[1]}`);
  }
  return [...out];
}

/** Page text with one line per block element, so a label's value is the next line. */
export function htmlToLines(html: string): string[] {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|dt|dd|dl|tr|td|th|section|article|span)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&ndash;|&#8211;/g, "–")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&ndash;|&#8211;/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

const LABELS = ["Budget", "Bedrooms", "Property type", "Intent", "Preferred area", "Timeline"] as const;

/** Reads "Budget AED 2M–3M Bedrooms 4 Property type Townhouse ..." style label/value pairs from page text. */
export function labelled(text: string): Partial<Record<(typeof LABELS)[number], string>> {
  const at = LABELS.map((l) => ({ l, i: text.search(new RegExp(`\\b${l}\\b`)) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  const res: Partial<Record<(typeof LABELS)[number], string>> = {};
  at.forEach((x, n) => {
    const end = at[n + 1]?.i ?? Math.min(text.length, x.i + x.l.length + 60);
    const v = text.slice(x.i + x.l.length, end).replace(/^\s*:?\s*/, "").trim();
    if (v && !(x.l in res)) res[x.l] = v.slice(0, 80);
  });
  return res;
}

function labelledLines(lines: string[]): ReturnType<typeof labelled> {
  const res: ReturnType<typeof labelled> = {};
  lines.forEach((ln, i) => {
    for (const l of LABELS) {
      if (l in res) continue;
      if (ln.toLowerCase() === l.toLowerCase() && lines[i + 1]) res[l] = lines[i + 1].slice(0, 80);
      else if (ln.toLowerCase().startsWith(l.toLowerCase() + ":")) res[l] = ln.slice(l.length + 1).trim().slice(0, 80);
    }
  });
  return res;
}

export function parseRequirement(url: string, html: string): NewSignal | null {
  const text = htmlToText(html);
  if (!/buyer/i.test(text)) return null;
  const byLine = labelledLines(htmlToLines(html));
  const f = Object.keys(byLine).length >= 3 ? byLine : labelled(text);
  const intent = (f.Intent || "").toLowerCase();
  if (intent && !/buy/.test(intent)) return null; // tenant / rental requirements are not buyers
  const title = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "")
    .replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (/\btenant\b|\bto rent\b|\brent\b/i.test(title) && !/\bbuy/i.test(title)) return null;
  const b = parseBudget(f.Budget ? (/aed/i.test(f.Budget) ? f.Budget : `AED ${f.Budget}`) : title);
  const beds = f.Bedrooms ? parseInt(f.Bedrooms, 10) : NaN;
  return {
    url,
    source_domain: DOMAIN,
    market_country: "AE",
    area: f["Preferred area"] ?? null,
    property_type: f["Property type"]?.toLowerCase() ?? null,
    bedrooms: Number.isFinite(beds) ? beds : null,
    budget_min: b.min,
    budget_max: b.max,
    currency: b.currency ?? "AED",
    timeline: f.Timeline?.toLowerCase() ?? null,
    title: title || null,
  };
}
