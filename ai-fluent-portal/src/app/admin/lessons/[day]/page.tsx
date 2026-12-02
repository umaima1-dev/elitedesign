import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { addResource, deleteResource, saveLesson } from "../../actions";
import type { Lesson, Resource } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EditLesson({ params }: { params: { day: string } }) {
  const sb = supabaseAdmin();
  const { data } = await sb.from("lessons").select("*").eq("day", Number(params.day)).maybeSingle();
  if (!data) notFound();
  const lesson = data as Lesson;
  const { data: res } = await sb.from("resources").select("*").eq("lesson_id", lesson.id).order("sort").order("created_at");
  const resources = (res ?? []) as Resource[];

  return (
    <>
      <p><Link href="/admin/lessons" className="muted">← All lessons</Link></p>
      <h1>Day {lesson.day}</h1>

      <form action={saveLesson} className="panel">
        <input type="hidden" name="id" value={lesson.id} />
        <input type="hidden" name="day" value={lesson.day} />
        <h2>Lesson</h2>
        <label className="field"><span>Title</span><input name="title" defaultValue={lesson.title} required /></label>
        <label className="field"><span>Short description</span><textarea name="summary" defaultValue={lesson.summary ?? ""} /></label>
        <label className="field">
          <span>Video link (YouTube, Google Drive, GoHighLevel, Vimeo, .mp4, or a full embed code)</span>
          <input name="video_url" defaultValue={lesson.video_url ?? ""} placeholder="https://..." />
        </label>
        <label className="field"><span>Task title</span><input name="task_title" defaultValue={lesson.task_title ?? ""} /></label>
        <label className="field"><span>Task instructions</span><textarea name="task_body" defaultValue={lesson.task_body ?? ""} style={{ minHeight: 140 }} /></label>
        <label className="row" style={{ marginBottom: 14 }}>
          <input type="checkbox" name="published" defaultChecked={lesson.published} /> <span>Visible to students</span>
        </label>
        <button className="btn">Save lesson</button>
      </form>

      <div className="panel">
        <h2>Resources ({resources.length})</h2>
        {resources.length === 0 && <p className="muted">Nothing attached yet.</p>}
        {resources.map((r) => (
          <div className="resource" key={r.id}>
            <header>
              <div>
                <span className="kind">{r.kind}</span>
                <h4>{r.title}</h4>
                <p>{r.file_name || r.url || (r.content ? `${r.content.length} characters of text` : "")}</p>
              </div>
              <form action={deleteResource}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="day" value={lesson.day} />
                <button className="btn btn-ghost btn-sm">Delete</button>
              </form>
            </header>
          </div>
        ))}
      </div>

      <form action={addResource} className="panel" encType="multipart/form-data">
        <input type="hidden" name="lesson_id" value={lesson.id} />
        <input type="hidden" name="day" value={lesson.day} />
        <h2>Add a resource</h2>
        <div className="grid-2">
          <label className="field"><span>Title</span><input name="title" required /></label>
          <label className="field">
            <span>Type</span>
            <select name="kind" defaultValue="link">
              <option value="link">Link / URL</option>
              <option value="file">Document / file</option>
              <option value="zip">Zip file</option>
              <option value="skill">Skill (.md or .zip)</option>
              <option value="prompt">Prompt (text)</option>
              <option value="text">Text</option>
              <option value="markdown">Markdown</option>
              <option value="html">HTML</option>
            </select>
          </label>
        </div>
        <label className="field"><span>Description (optional)</span><input name="description" /></label>
        <p className="muted small" style={{ margin: "0 0 10px" }}>Fill in <b>one</b> of the three: a file to upload, pasted text, or a link.</p>
        <label className="field"><span>Upload a file (up to 25 MB)</span><input type="file" name="file" /></label>
        <label className="field"><span>Or paste text / prompt / Markdown / HTML</span><textarea name="content" style={{ minHeight: 120 }} /></label>
        <label className="field"><span>Or a link</span><input name="url" placeholder="https://..." /></label>
        <button className="btn">Add resource</button>
      </form>
    </>
  );
}
