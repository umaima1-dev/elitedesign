import { z } from "zod";
import { checkPhone, hashValue, validEmail } from "@/lib/pipeline/contact";
import { getConfig } from "@/lib/config";
import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

const Body = z.object({ phone: z.string().max(30).optional(), email: z.string().max(120).optional(), note: z.string().max(300).optional() });

// A buyer asked for removal: anonymise their leads and block them from coming back.
export async function POST(req: Request) {
  return guard(async () => {
    const staff = await requireStaff(req);
    const b = Body.safeParse(await req.json().catch(() => null));
    if (!b.success || (!b.data.phone && !b.data.email)) return json({ error: "Give a phone number (with country code) or an email" }, 400);
    const salt = getConfig().hashSalt;
    const hashes: Array<{ h: string; kind: "phone" | "email" }> = [];
    if (b.data.phone) {
      const p = checkPhone(b.data.phone);
      if (!p.e164) return json({ error: "Phone must include the country code, e.g. +971…" }, 400);
      hashes.push({ h: hashValue(p.e164, salt), kind: "phone" });
    }
    if (b.data.email) {
      const e = validEmail(b.data.email);
      if (!e) return json({ error: "Invalid email" }, 400);
      hashes.push({ h: hashValue(e, salt), kind: "email" });
    }
    const store = getStore();
    for (const x of hashes) await store.addSuppression(x.h, x.kind, b.data.note ?? null);
    const n = await store.anonymiseByHash(hashes.map((x) => x.h));
    await store.audit(staff.email, "removal", "lead", null, { anonymised: n });
    return json({ anonymised: n, blocked: hashes.length });
  });
}
