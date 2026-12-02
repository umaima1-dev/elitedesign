import { supabaseAdmin } from "@/lib/supabase/admin";
import { relativeTime } from "@/lib/util";
import { TRACKS } from "@/lib/curriculum";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const sb = supabaseAdmin();
  const [{ data: studentsRaw }, { data: progress }, { data: lessons }, { data: questions }] = await Promise.all([
    sb.from("profiles").select("*").eq("role", "student").order("created_at", { ascending: false }),
    sb.from("progress").select("user_id,lesson_id,video_done,task_done"),
    sb.from("lessons").select("id,day").eq("published", true),
    sb.from("questions").select("id,message,created_at,slack_status,user_id,lesson_id").order("created_at", { ascending: false }).limit(8),
  ]);
  const students = (studentsRaw ?? []) as Profile[];
  const total = lessons?.length ?? 14;
  const lessonIds = new Set((lessons ?? []).map((l) => l.id));
  const dayById = new Map((lessons ?? []).map((l) => [l.id, l.day]));
  const nameById = new Map(students.map((s) => [s.id, s.username]));

  const stat = (uid: string) => {
    const mine = (progress ?? []).filter((p) => p.user_id === uid && lessonIds.has(p.lesson_id));
    return {
      watched: mine.filter((p) => p.video_done).length,
      tasks: mine.filter((p) => p.task_done).length,
      complete: mine.filter((p) => p.video_done && p.task_done).length,
    };
  };
  const stats = students.map((s) => ({ s, ...stat(s.id) }));
  const weekAgo = Date.now() - 7 * 86400000;
  const active7 = students.filter((s) => s.last_login_at && new Date(s.last_login_at).getTime() > weekAgo).length;
  const avg = stats.length ? Math.round((stats.reduce((a, x) => a + x.complete, 0) / (stats.length * total)) * 100) : 0;
  const finished = stats.filter((x) => x.complete >= total && total > 0).length;
  const trackLabel = (t: string | null) => TRACKS.find((x) => x.id === t)?.label ?? "Not chosen";

  return (
    <>
      <h1>Progress</h1>
      <div className="stats">
        <div className="stat"><b>{students.length}</b><span className="muted small">Students</span></div>
        <div className="stat"><b>{active7}</b><span className="muted small">Signed in this week</span></div>
        <div className="stat"><b>{avg}%</b><span className="muted small">Average completion</span></div>
        <div className="stat"><b>{finished}</b><span className="muted small">Finished all {total} days</span></div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Student</th><th>Track</th><th>Lessons complete</th><th>Videos</th><th>Tasks</th><th>Last login</th></tr>
          </thead>
          <tbody>
            {stats.length === 0 && <tr><td colSpan={6} className="muted">No students yet. Add some under Students.</td></tr>}
            {stats.map(({ s, watched, tasks, complete }) => (
              <tr key={s.id}>
                <td><b>{s.full_name || s.username}</b><br /><span className="muted small">@{s.username}{s.is_active ? "" : " · disabled"}</span></td>
                <td>{trackLabel(s.track)}</td>
                <td><div className="bar"><i style={{ width: `${total ? (complete / total) * 100 : 0}%` }} /></div><span className="small muted">{complete}/{total}</span></td>
                <td>{watched}/{total}</td>
                <td>{tasks}/{total}</td>
                <td>{relativeTime(s.last_login_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ margin: "30px 0 12px" }}>Latest questions sent to Slack</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>From</th><th>Day</th><th>Question</th><th>Slack</th><th>When</th></tr></thead>
          <tbody>
            {(questions ?? []).length === 0 && <tr><td colSpan={5} className="muted">No questions yet.</td></tr>}
            {(questions ?? []).map((q) => (
              <tr key={q.id}>
                <td>@{nameById.get(q.user_id) ?? "unknown"}</td>
                <td>{dayById.get(q.lesson_id) ?? "-"}</td>
                <td style={{ maxWidth: 420 }}>{q.message}</td>
                <td>{q.slack_status === "sent" ? "Delivered" : q.slack_status}</td>
                <td>{relativeTime(q.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
