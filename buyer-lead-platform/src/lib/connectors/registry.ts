import type { Source } from "../types";
import { DOMAIN as PC, INDEX_URL, parseRequirement, requirementLinks } from "./propertyconnect";
import type { NewSignal } from "../types";

export interface Connector {
  domain: string;
  indexUrl: string;
  links(html: string): string[];
  parse(url: string, html: string): NewSignal | null;
}

export const CONNECTORS: Connector[] = [{ domain: PC, indexUrl: INDEX_URL, links: requirementLinks, parse: parseRequirement }];

/** Domains this system must never collect from automatically, whatever an admin flags (terms prohibit it). */
export const NEVER_AUTOMATE: Record<string, string> = {
  "buyerslist.com.au": "End User Agreement clause 13(d) prohibits scraping; agents-only platform",
  "buyerscout.com": "Terms section 11 prohibits scraping or harvesting user data",
  "dubizzle.com": "Terms prohibit scraping, bots and compiling a database from the platform",
  "dubizzle.sa": "Terms prohibit scraping, bots and compiling a database from the platform",
  "dubizzle.com.eg": "Terms prohibit automated scraping and collecting personal data for commercial purposes",
  "gumtree.com": "Terms prohibit robots, scrapers and harvesting information about others",
  "gumtree.com.au": "Terms prohibit scraping, crawling and extracting content without written consent",
  "aqarcity.net": "Terms 5-2 prohibit scraping; 5-4 prohibits using displayed contact details for unsolicited marketing",
  "propertytribes.com": "Terms prohibit automated means to monitor or copy the network",
  "expatriates.com": "Terms prohibit automated downloading and collecting personal data for commercial purposes",
  "facebook.com": "Terms prohibit automated collection",
  "instagram.com": "Terms prohibit automated collection",
  "linkedin.com": "Terms prohibit automated collection",
  "craigslist.org": "Terms prohibit automated collection",
  "kijiji.ca": "Terms restrict automated collection",
  "reddit.com": "Automated access needs Reddit's approval",
  "x.com": "Terms prohibit automated collection",
};

export function blockedReason(domain: string): string | null {
  const d = domain.toLowerCase().replace(/^www\./, "");
  for (const [k, why] of Object.entries(NEVER_AUTOMATE)) if (d === k || d.endsWith("." + k)) return why;
  return null;
}

/** A connector runs only for a source that is approved, active, flagged scrape_allowed and not on the never list. */
export function runnable(src: Source): Connector | null {
  if (!src.approved || !src.active || !src.scrape_allowed) return null;
  if (blockedReason(src.domain)) return null;
  const d = src.domain.toLowerCase().replace(/^www\./, "");
  return CONNECTORS.find((c) => c.domain === d) ?? null;
}
