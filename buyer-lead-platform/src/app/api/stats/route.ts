import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";
export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    return json(await getStore().stats());
  });
}
