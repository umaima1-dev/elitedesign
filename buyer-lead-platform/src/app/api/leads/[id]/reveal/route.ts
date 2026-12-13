import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

// Showing the full contact is logged (scope section 9).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const staff = await requireStaff(req);
    const { id } = await ctx.params;
    const store = getStore();
    const lead = await store.getLead(id);
    if (!lead) return json({ error: "Not found" }, 404);
    await store.audit(staff.email, "contact:reveal", "lead", id);
    return json({ phone: lead.phone_e164, email: lead.email, name: lead.buyer_name, source_url: lead.source_url });
  });
}
