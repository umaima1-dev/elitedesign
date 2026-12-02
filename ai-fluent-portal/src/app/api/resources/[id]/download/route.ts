import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const EXT: Record<string, { ext: string; mime: string }> = {
  markdown: { ext: "md", mime: "text/markdown; charset=utf-8" },
  html: { ext: "html", mime: "text/html; charset=utf-8" },
  text: { ext: "txt", mime: "text/plain; charset=utf-8" },
  prompt: { ext: "txt", mime: "text/plain; charset=utf-8" },
  skill: { ext: "md", mime: "text/markdown; charset=utf-8" },
};

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // RLS on `resources` ensures students only see resources of published lessons.
  const { data: r } = await supabaseServer().from("resources").select("*").eq("id", params.id).single();
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (r.storage_path) {
    const { data, error } = await supabaseAdmin()
      .storage.from("resources")
      .createSignedUrl(r.storage_path, 60, { download: r.file_name || true });
    if (error || !data) return NextResponse.json({ error: "File unavailable" }, { status: 404 });
    return NextResponse.redirect(data.signedUrl);
  }

  if (r.content) {
    const meta = EXT[r.kind] ?? EXT.text;
    const safe = r.title.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "resource";
    return new Response(r.content, {
      headers: {
        "Content-Type": meta.mime,
        "Content-Disposition": `attachment; filename="${safe}.${meta.ext}"`,
      },
    });
  }

  if (r.url) return NextResponse.redirect(r.url);
  return NextResponse.json({ error: "Empty resource" }, { status: 404 });
}
