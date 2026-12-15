import { SKIP, sitemapLocs } from "./extract";
import type { ScrapeFetcher } from "./fetcher";
import { sameSite } from "./url";

/** Fallback when a landing page shows few listing links: read the sitemap (and up to 3 child sitemaps). */
export async function sitemapListingLinks(f: ScrapeFetcher, siteUrl: string, pattern: RegExp, max: number): Promise<string[]> {
  const origin = new URL(siteUrl).origin;
  const candidates = [`${origin}/sitemap.xml`, ...(f.sitemaps.get(origin) ?? [])].filter((u, i, a) => a.indexOf(u) === i);
  const found = new Set<string>();
  for (const sm of candidates.slice(0, 2)) {
    if (!sameSite(sm, siteUrl)) continue;
    const page = await f.get(sm);
    if (!page.ok) continue;
    const locs = sitemapLocs(page.text);
    const children = locs.filter((l) => /\.xml(\.gz)?(\?|$)/i.test(l) && sameSite(l, siteUrl));
    const pages = locs.filter((l) => !children.includes(l));
    for (const p of pages) if (pattern.test(p) && !SKIP.test(p) && sameSite(p, siteUrl)) found.add(p);
    if (!pages.length) {
      const ranked = children.sort((a, b) => Number(/listing|propert|ads?|sale|buy/i.test(b)) - Number(/listing|propert|ads?|sale|buy/i.test(a)));
      for (const c of ranked.slice(0, 3)) {
        const cp = await f.get(c);
        if (!cp.ok) continue;
        for (const l of sitemapLocs(cp.text)) if (pattern.test(l) && !SKIP.test(l) && sameSite(l, siteUrl)) found.add(l);
        if (found.size >= max) break;
      }
    }
    if (found.size >= max) break;
  }
  return [...found].slice(0, max);
}
