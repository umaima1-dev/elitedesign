import { z } from "zod";

/** A property listing read from a public page. Inventory data, not a buyer lead; it holds no phone numbers or emails. */
export const ListingSchema = z.object({
  id: z.string().min(8),
  source: z.string().min(2).max(60),
  url: z.string().url().max(1000),
  title: z.string().min(3).max(300),
  price: z.number().positive().max(1e12).nullable(),
  currency: z.string().length(3).nullable(),
  beds: z.number().int().min(0).max(30).nullable(),
  baths: z.number().int().min(0).max(30).nullable(),
  area_sqft: z.number().min(20).max(2_000_000).nullable(),
  location: z.string().max(200).nullable(),
  images: z.array(z.string().url().max(1000)).max(12),
  description: z.string().max(4000).nullable(),
  country: z.string().length(2),
  scrapedAt: z.string().min(10),
});
export type Listing = z.infer<typeof ListingSchema>;

export type ListingFields = Omit<Listing, "id" | "source" | "url" | "country" | "scrapedAt">;

export interface SiteAdapter {
  slug: string;
  name: string;
  url: string;
  country: string; // ISO-2
  mode: "http" | "browser";
  enabled: boolean;
  disabledReason?: string;
  /** Currency to assume when a page shows "$" or a bare "riyal" */
  currency?: string;
  /** Which same-site links on the landing page / sitemap are listing pages */
  linkPattern?: RegExp;
  maxListings?: number;
  parseListing(html: string, url: string): Partial<ListingFields> | null;
}

export interface ListingRow extends Listing {
  first_seen: string;
  last_seen: string;
  active: boolean;
}

export interface ListingFilter {
  source?: string;
  country?: string;
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  active?: boolean;
  limit: number;
  offset: number;
}

export interface ScrapeRun {
  source: string;
  started_at: string;
  finished_at: string;
  ok: boolean;
  fetched: number;
  saved: number;
  error: string | null;
}

const NULLABLE = ["price", "currency", "beds", "baths", "area_sqft", "location", "description"] as const;

/** Validate a listing. Bad optional values become null; a listing missing id, url, title or country is dropped (null). Never throws. */
export function sanitizeListing(raw: unknown): Listing | null {
  const first = ListingSchema.safeParse(raw);
  if (first.success) return first.data;
  if (typeof raw !== "object" || raw === null) return null;
  const fixed: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const issue of first.error.issues) {
    const k = String(issue.path[0] ?? "");
    if ((NULLABLE as readonly string[]).includes(k)) fixed[k] = null;
    else if (k === "images") fixed.images = Array.isArray(fixed.images) ? (fixed.images as unknown[]).filter((x) => z.string().url().safeParse(x).success).slice(0, 12) : [];
  }
  const second = ListingSchema.safeParse(fixed);
  return second.success ? second.data : null;
}
