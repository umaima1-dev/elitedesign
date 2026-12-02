import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Lesson } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LessonsAdmin() {
  const sb = supabaseAdmin();
  const [{ data }, { data: res }] = await Promise.all([sb.from("lessons").select("*").order("day"), sb.from("resources").select("lesson_id")]);
  const counts = new Map<number, number>();
  (res ?? []).forEach((r) => counts.set(r.lesson_id, (counts.get(r.lesson_id) ?? 0) + 1));
  const lessons = (data ?? []) as Lesson[];
  return (
    <>
      <h1>Lessons and files</h1>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Day</th><th>Title</th><th>Video</th><th>Task</th><th>Files</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {lessons.map((l) => (
              <tr key={l.id}>
                <td><b>{l.day}</b></td>
                <td>{l.title}</td>
                <td>{l.video_url ? <span className="ok">Added</span> : <span className="error">Missing</span>}</td>
                <td>{l.task_title ? "Yes" : <span className="muted">None</span>}</td>
                <td>{counts.get(l.id) ?? 0}</td>
                <td>{l.published ? "Live" : "Hidden"}</td>
                <td><Link className="btn btn-ghost btn-sm" href={`/admin/lessons/${l.day}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
