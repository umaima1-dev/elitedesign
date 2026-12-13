import { z } from "zod";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/consent";
import { ingest } from "@/lib/pipeline/ingest";
import type { Region } from "@/lib/types";
import { deps, guard, json } from "@/lib/server/context";
export const runtime = "nodejs";

const Body = z.object({
  name: z.string().max(80).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().max(120).optional(),
  market_country: z.string().length(2),
  market_city: z.string().max(80).optional(),
  property_type: z.enum(["apartment", "villa", "townhouse", "penthouse", "land", "office", "commercial", "other"]).optional(),
  budget_min: z.coerce.number().nonnegative().optional(),
  budget_max: z.coerce.number().nonnegative().optional(),
  currency: z.string().length(3).optional(),
  timeline: z.string().max(60).optional(),
  requirement: z.string().min(10).max(1000),
  consent: z.literal(true),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

// best effort limiter (per server instance)
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 8;
}

export async function POST(req: Request) {
  return guard(async () => {
    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    if (limited(ip)) return json({ error: "Too many requests, try again later" }, 429);
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success) return json({ error: "Please check the form and tick the consent box" }, 400);
    if (!b.data.phone && !b.data.email) return json({ error: "Give a phone number or an email" }, 400);
    const d = deps();
    const regions = [...new Set((await d.store.listTargets()).filter((t) => t.active).map((t) => t.region))] as Region[];
    const v = b.data;
    await ingest(
      {
        origin: "form",
        platform: "buyer form",
        url: null,
        postedAt: new Date().toISOString(),
        name: v.name ?? null,
        text: v.requirement,
        phoneRaw: v.phone ?? null,
        emailRaw: v.email ?? null,
        fields: {
          market_country: v.market_country.toUpperCase(),
          market_city: v.market_city ?? null,
          property_type: v.property_type ?? null,
          budget_min: v.budget_min ?? null,
          budget_max: v.budget_max ?? null,
          currency: v.currency?.toUpperCase() ?? null,
          timeline: v.timeline ?? null,
        },
        consent: { basis: "form_consent", wording_version: CONSENT_VERSION, note: CONSENT_TEXT.slice(0, 120), at: new Date().toISOString() },
      },
      { store: d.store, cfg: d.cfg, classifier: d.classifier, regions },
    );
    return json({ ok: true }); // same answer for duplicates, so nothing leaks
  });
}
