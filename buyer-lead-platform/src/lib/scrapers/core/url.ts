import { createHash } from "node:crypto";

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|sessionid$)/i;

/** Canonical form used for ids and de-duplication: no hash, no www, no tracking params, no trailing slash. */
export function canonicalUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    let s = u.toString();
    if (u.pathname.length > 1) s = s.replace(/\/(\?|$)/, "$1");
    return s;
  } catch {
    return null;
  }
}

export function listingId(url: string): string {
  return createHash("sha256").update(canonicalUrl(url) ?? url).digest("hex").slice(0, 32);
}

export function sameSite(a: string, b: string): boolean {
  try {
    const h = (x: string) => new URL(x).hostname.toLowerCase().replace(/^www\./, "");
    return h(a) === h(b);
  } catch {
    return false;
  }
}
