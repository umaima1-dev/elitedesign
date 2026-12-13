import { z } from "zod";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    return json(await getStore().listSources());
  });
}

const Body = z.object({
  name: z.string().min(2).max(80),
  domain: z.string().min(3).max(120).transform((d) => d.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")),
  kind: z.enum(["website", "forum", "social", "manual"]),
  terms_url: z.string().url().max(300).optional(),
  export_reference: z.boolean().optional(),
});

// New sources start unapproved. Nothing is collected from them until an admin records an approval.
export async function POST(req: Request) {
  return guard(async () => {
    const staff = await requireStaff(req, true);
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(b.data.domain)) return json({ error: "Invalid source" }, 400);
    const db = getStore().client;
    const r = await db.from("sources").insert({ ...b.data, approved: false }).select("id").single();
    if (r.error) return json({ error: r.error.code === "23505" ? "Source already exists" : "Could not save" }, 400);
    await getStore().audit(staff.email, "source:create", "source", r.data.id, { domain: b.data.domain });
    return json({ id: r.data.id }, 201);
  });
}
