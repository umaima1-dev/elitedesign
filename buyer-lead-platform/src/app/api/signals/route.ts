import { getStore, guard, json, requireStaff } from "@/lib/server/context";
export const runtime = "nodejs";

// Anonymous demand read from public pages. Contains no personal data.
export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    return json(await getStore().listSignals(200));
  });
}
