import { parseImport, rowToCandidate } from "@/lib/import";
import { ingest } from "@/lib/pipeline/ingest";
import type { Region } from "@/lib/types";
import { deps, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_ROWS = 1000;

export async function POST(req: Request) {
  return guard(async () => {
    const staff = await requireStaff(req);
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    const basis = String(form?.get("basis") || "").trim();
    if (!(file instanceof File)) return json({ error: "Choose a CSV or XLSX file" }, 400);
    if (basis.length < 10) return json({ error: "Say how these details were obtained (at least 10 characters)" }, 400);
    if (file.size > 5_000_000) return json({ error: "File is too large (5 MB max)" }, 400);
    if (!/\.(csv|xlsx)$/i.test(file.name)) return json({ error: "Only .csv and .xlsx files" }, 400);
    const rows = (await parseImport(Buffer.from(await file.arrayBuffer()), file.name)).slice(0, MAX_ROWS);
    const d = deps();
    const regions = [...new Set((await d.store.listTargets()).filter((t) => t.active).map((t) => t.region))] as Region[];
    const ctx = { store: d.store, cfg: d.cfg, classifier: d.classifier, regions };
    const out = { rows: rows.length, qualified: 0, review: 0, rejected: 0, skipped_no_contact: 0, dropped: {} as Record<string, number> };
    for (const r of rows) {
      const c = rowToCandidate(r, basis);
      if (!c) { out.skipped_no_contact++; continue; }
      const o = await ingest(c, ctx);
      if (o.kind === "inserted") out[o.status]++;
      else out.dropped[o.reason] = (out.dropped[o.reason] ?? 0) + 1;
    }
    await d.store.audit(staff.email, "import", "leads", null, { file: file.name, ...out });
    return json(out);
  });
}
