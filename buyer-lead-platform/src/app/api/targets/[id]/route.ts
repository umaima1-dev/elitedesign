import { z } from "zod";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

const Body = z.object({
  active: z.boolean().optional(),
  queries: z.array(z.string().min(5).max(160)).min(1).max(20).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const staff = await requireStaff(req, true);
    const { id } = await ctx.params;
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success) return json({ error: "Invalid request" }, 400);
    const r = await getStore().client.from("targets").update(b.data).eq("id", id);
    if (r.error) return json({ error: "Could not save" }, 400);
    await getStore().audit(staff.email, "target:update", "target", id);
    return json({ ok: true });
  });
}
