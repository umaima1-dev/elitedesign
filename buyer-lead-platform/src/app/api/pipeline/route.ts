import { runPipeline } from "@/lib/pipeline/run";
import { deps, guard, json, requireCron } from "@/lib/server/context";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/pipeline?stage=collect|process|signals|all   (Authorization: Bearer CRON_SECRET)
export async function POST(req: Request) {
  return guard(async () => {
    requireCron(req);
    const stage = new URL(req.url).searchParams.get("stage") || "all";
    if (!["collect", "process", "signals", "all"].includes(stage)) return json({ error: "bad stage" }, 400);
    const d = deps();
    const stats = await runPipeline({ stage: stage as "collect" | "process" | "signals" | "all", ...d });
    await d.store.audit("cron", `pipeline:${stage}`, "run", null, stats);
    return json(stats);
  });
}
