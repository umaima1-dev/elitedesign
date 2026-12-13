import { z } from "zod";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    return json(await getStore().listTargets());
  });
}

const Body = z.object({
  name: z.string().min(2).max(80),
  region: z.enum(["UAE", "GCC", "UK", "US", "AU", "CROSS"]),
  queries: z.array(z.string().min(5).max(160)).min(1).max(20),
});

export async function POST(req: Request) {
  return guard(async () => {
    const staff = await requireStaff(req, true);
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success) return json({ error: "Invalid target" }, 400);
    const r = await getStore().client.from("targets").insert(b.data).select("id").single();
    if (r.error) return json({ error: "Could not save" }, 400);
    await getStore().audit(staff.email, "target:create", "target", r.data.id);
    return json({ id: r.data.id }, 201);
  });
}
