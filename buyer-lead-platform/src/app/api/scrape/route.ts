import { getConfig } from "@/lib/config";
import { getAdapter } from "@/lib/scrapers/registry";
import { runAll, runSite } from "@/lib/scrapers/runner";
import { getStore, guard, json, requireCron } from "@/lib/server/context";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/scrape?slug=findyway   (Authorization: Bearer CRON_SECRET)
// Without slug it runs every enabled site until the time budget is used. Prefer one slug per call on Vercel;
// use scripts/scrape.ts (GitHub Actions) for full runs.
export async function POST(req: Request) {
  return guard(async () => {
    requireCron(req);
    const slug = new URL(req.url).searchParams.get("slug");
    const cfg = getConfig();
    const store = getStore();
    const deadline = Date.now() + 50_000;
    if (slug) {
      if (!getAdapter(slug)) return json({ error: "unknown site" }, 404);
      const out = await runSite(slug, { store, cfg, deadline });
      await store.audit("cron", "scrape:site", "site", null, out);
      return json(out);
    }
    const out = await runAll({ store, cfg, deadline });
    await store.audit("cron", "scrape:all", "site", null, out);
    return json(out);
  });
}
