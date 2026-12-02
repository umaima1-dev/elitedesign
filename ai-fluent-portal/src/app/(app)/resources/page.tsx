import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import ResourceLibrary, { type LibRow } from "@/components/ResourceLibrary";
import type { Resource } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  await requireUser();
  const sb = supabaseServer();
  const [{ data: res }, { data: lessons }] = await Promise.all([
    sb.from("resources").select("*").order("sort").order("created_at"),
    sb.from("lessons").select("id,day,title").eq("published", true),
  ]);
  const byId = new Map((lessons ?? []).map((l) => [l.id, l]));
  const rows: LibRow[] = ((res ?? []) as Resource[])
    .filter((r) => byId.has(r.lesson_id))
    .map((r) => ({ ...r, day: byId.get(r.lesson_id)!.day, lesson_title: byId.get(r.lesson_id)!.title }));

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Resource library</p>
        <h1>
          Every file, <i>in one place</i>
        </h1>
        <p className="lead">{rows.length} resources from the days you have unlocked so far. New files appear as each day opens.</p>
      </header>
      <ResourceLibrary rows={rows} />
      <div style={{ height: 90 }} />
    </>
  );
}
