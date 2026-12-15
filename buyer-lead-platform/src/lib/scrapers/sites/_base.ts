import { extract } from "../core/extract";
import type { ListingFields, SiteAdapter } from "../types";

type Override = (html: string, url: string, generic: Partial<ListingFields>) => Partial<ListingFields> | null;

export interface SiteConfig extends Omit<SiteAdapter, "parseListing" | "mode" | "enabled"> {
  mode?: SiteAdapter["mode"];
  enabled?: boolean;
  /** Site-specific tweaks applied on top of the generic extractor (CSS/regex selectors go here) */
  refine?: Override;
}

/** Every adapter starts from the generic extractor (JSON-LD, OpenGraph, meta, visible text). Add `refine` once you have a real page fixture. */
export function defineSite(c: SiteConfig): SiteAdapter {
  const { refine, mode, enabled, ...rest } = c;
  return {
    ...rest,
    mode: mode ?? "http",
    enabled: enabled ?? true,
    parseListing(html, url) {
      const g = extract(html, url, { currency: c.currency });
      if (!g.isListing) return null;
      const { isListing: _drop, ...fields } = g;
      void _drop;
      return refine ? refine(html, url, fields) : fields;
    },
  };
}
