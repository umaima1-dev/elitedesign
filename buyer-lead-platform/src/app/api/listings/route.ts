import { getStore, guard, json, requireStaff } from "@/lib/server/context";

export const runtime = "nodejs";

const numParam = (v: string | null) => {
  if (v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

// GET /api/listings?source=&country=&min_price=&max_price=&beds=&page=1&per_page=50
export async function GET(req: Request) {
  return guard(async () => {
    await requireStaff(req);
    const q = new URL(req.url).searchParams;
    const perPage = Math.min(Math.max(numParam(q.get("per_page")) ?? 50, 1), 100);
    const page = Math.max(numParam(q.get("page")) ?? 1, 1);
    const country = q.get("country")?.toUpperCase();
    if (country && !/^[A-Z]{2}$/.test(country)) return json({ error: "bad country" }, 400);
    const source = q.get("source") || undefined;
    if (source && !/^[a-z0-9-]{2,40}$/.test(source)) return json({ error: "bad source" }, 400);
    const { rows, total } = await getStore().listListings({
      source,
      country,
      minPrice: numParam(q.get("min_price")),
      maxPrice: numParam(q.get("max_price")),
      minBeds: numParam(q.get("beds")),
      active: q.get("include_inactive") === "1" ? undefined : true,
      limit: perPage,
      offset: (page - 1) * perPage,
    });
    return json({ page, per_page: perPage, total, listings: rows });
  });
}
