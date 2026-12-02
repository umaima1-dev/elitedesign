import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveLink } from "../actions";
import type { HomeLink } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LinksAdmin() {
  const { data } = await supabaseAdmin().from("home_links").select("*").order("sort");
  const links = (data ?? []) as HomeLink[];
  return (
    <>
      <h1>Home tiles</h1>
      <p className="muted">The three quick-access tiles on every student&apos;s home page. Leave the URL empty to show &quot;Coming soon&quot;.</p>
      {links.map((l) => (
        <form key={l.id} action={saveLink} className="panel">
          <input type="hidden" name="id" value={l.id} />
          <div className="grid-2">
            <label className="field"><span>Title</span><input name="title" defaultValue={l.title} required /></label>
            <label className="field"><span>URL</span><input name="url" defaultValue={l.url ?? ""} placeholder="https://..." /></label>
          </div>
          <label className="field"><span>Description</span><input name="description" defaultValue={l.description ?? ""} /></label>
          <button className="btn btn-sm">Save</button>
        </form>
      ))}
    </>
  );
}
