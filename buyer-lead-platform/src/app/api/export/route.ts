import { buildCsv, buildXlsx } from "@/lib/export";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";
export const maxDuration = 60;

// GET /api/export?format=csv|xlsx   or   ?dry=1 for a count only
export async function GET(req: Request) {
  return guard(async () => {
    const staff = await requireStaff(req);
    const u = new URL(req.url);
    const store = getStore();
    const leads = await store.deliverableLeads();
    if (u.searchParams.get("dry")) return json({ count: leads.length });
    const format = u.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
    if (!leads.length) return json({ error: "No approved leads waiting to be exported" }, 404);
    const sources = await store.listSources();
    const body = format === "xlsx" ? new Uint8Array(await buildXlsx(leads, sources)) : buildCsv(leads, sources);
    const exportId = await store.createExport(staff.email, format, leads.length);
    await store.markExported(leads.map((l) => l.id), exportId, new Date().toISOString());
    await store.audit(staff.email, "export", "leads", exportId, { count: leads.length, format });
    const name = `buyer-leads-${new Date().toISOString().slice(0, 10)}.${format}`;
    return new Response(body, {
      headers: {
        "content-type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${name}"`,
        "cache-control": "no-store",
      },
    });
  });
}
