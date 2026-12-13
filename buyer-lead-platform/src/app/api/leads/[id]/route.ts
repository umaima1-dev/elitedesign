import { z } from "zod";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

const Body = z.object({ decision: z.enum(["approved", "rejected"]), note: z.string().max(500).optional() });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const staff = await requireStaff(req);
    const { id } = await ctx.params;
    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success) return json({ error: "Invalid request" }, 400);
    const store = getStore();
    const lead = await store.getLead(id);
    if (!lead) return json({ error: "Not found" }, 404);
    if (body.data.decision === "approved" && !lead.phone_e164 && !lead.email) return json({ error: "A lead needs a valid contact before approval" }, 400);
    await store.decideLead(id, body.data.decision, staff.email, body.data.note ?? null);
    await store.audit(staff.email, `lead:${body.data.decision}`, "lead", id);
    return json({ ok: true });
  });
}
