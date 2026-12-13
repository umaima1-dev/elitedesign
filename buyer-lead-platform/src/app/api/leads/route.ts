import { getStore, guard, json, publicLead, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    const u = new URL(req.url);
    const status = u.searchParams.get("status") || undefined;
    if (status && !["qualified", "review", "rejected"].includes(status)) return json({ error: "bad status" }, 400);
    const decision = u.searchParams.get("decision");
    const leads = await getStore().listLeads({
      status,
      q: u.searchParams.get("q") || undefined,
      limit: Number(u.searchParams.get("limit") || 100),
      decision: decision === "none" || decision === "approved" || decision === "rejected" ? decision : undefined,
    });
    return json(leads.map(publicLead));
  });
}
