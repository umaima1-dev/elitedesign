import { supabaseAdmin } from "@/lib/supabase/admin";
import { embedDocuments, toPgVector } from "@/lib/ai";
import { PLATFORM_GUIDE } from "@/lib/platform-guide";

function chunk(text: string, max = 900): string[] {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const p of paras) {
    if ((cur + "\n\n" + p).length > max && cur) {
      out.push(cur);
      cur = p;
    } else {
      cur = cur ? cur + "\n\n" + p : p;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Rebuilds the vector index from the platform guide, lessons and text resources. */
export async function reindexKnowledgeBase(): Promise<{ chunks: number }> {
  const sb = supabaseAdmin();
  const docs: { source: string; text: string }[] = [{ source: "Platform guide", text: PLATFORM_GUIDE }];

  const { data: lessons } = await sb.from("lessons").select("id,day,title,summary,task_title,task_body,published").order("day");
  const { data: resources } = await sb.from("resources").select("lesson_id,title,description,kind,url,content");
  const dayById = new Map<number, number>((lessons ?? []).map((l) => [l.id, l.day]));

  for (const l of (lessons ?? []).filter((l) => l.published)) {
    docs.push({
      source: `Day ${l.day}`,
      text: `Day ${l.day}: ${l.title}\n\n${l.summary ?? ""}\n\nTask: ${l.task_title ?? ""}\n${l.task_body ?? ""}`,
    });
  }
  for (const r of resources ?? []) {
    const day = dayById.get(r.lesson_id);
    if (!day) continue;
    const body = r.content ? r.content.slice(0, 6000) : r.url ? `Link: ${r.url}` : "";
    docs.push({
      source: `Day ${day} resource: ${r.title}`,
      text: `Resource for Day ${day}: ${r.title} (${r.kind}). ${r.description ?? ""}\n\n${body}`,
    });
  }

  const rows = docs.flatMap((d) => chunk(d.text).map((c) => ({ source: d.source, content: c })));
  if (!rows.length) return { chunks: 0 };

  const vectors = await embedDocuments(rows.map((r) => `${r.source}\n${r.content}`));

  // Replace the index only after embeddings succeeded, so a failed run keeps the old index.
  await sb.from("kb_chunks").delete().gte("id", 0);
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100).map((r, j) => ({ ...r, embedding: toPgVector(vectors[i + j]) }));
    const { error } = await sb.from("kb_chunks").insert(batch);
    if (error) throw new Error(error.message);
  }
  return { chunks: rows.length };
}
