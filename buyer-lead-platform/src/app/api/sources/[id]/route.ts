import { z } from "zod";
import { blockedReason } from "@/lib/connectors/registry";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

const Body = z.object({
  approved: z.boolean().optional(),
  approval_note: z.string().min(5).max(500).optional(),
  active: z.boolean().optional(),
  export_reference: z.boolean().optional(),
  scrape_allowed: z.boolean().optional(),
  scrape_note: z.string().min(5).max(500).optional(),
  terms_url: z.string().url().max(300).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const staff = await requireStaff(req, true);
    const { id } = await ctx.params;
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success) return json({ error: "Invalid request" }, 400);
    const patch: Record<string, unknown> = { ...b.data };
    if (b.data.approved === true) {
      if (!b.data.approval_note) return json({ error: "Record how the source was approved (terms review, permission, API)" }, 400);
      patch.approved_by = staff.email;
      patch.approved_at = new Date().toISOString();
    }
    if (b.data.scrape_allowed === true) {
      const why = blockedReason((await getStore().client.from("sources").select("domain").eq("id", id).single()).data?.domain ?? "");
      if (why) return json({ error: `Automated collection is not allowed for this source: ${why}` }, 400);
      if (!b.data.scrape_note) return json({ error: "Record the terms/robots review that allows automated reading of public pages" }, 400);
    }
    if (b.data.approved === false) Object.assign(patch, { approved_by: null, approved_at: null });
    const r = await getStore().client.from("sources").update(patch).eq("id", id);
    if (r.error) return json({ error: "Could not save" }, 400);
    await getStore().audit(staff.email, "source:update", "source", id, b.data);
    return json({ ok: true });
  });
}
