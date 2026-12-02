import { supabaseAdmin } from "@/lib/supabase/admin";
import { relativeTime } from "@/lib/util";
import CreateStudents from "./CreateStudents";
import RowActions from "./RowActions";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const { data } = await supabaseAdmin().from("profiles").select("*").eq("role", "student").order("created_at", { ascending: false });
  const students = (data ?? []) as Profile[];
  return (
    <>
      <h1>Students</h1>
      <CreateStudents />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Student</th><th>Username</th><th>Reply email</th><th>Last login</th><th>Actions</th></tr></thead>
          <tbody>
            {students.length === 0 && <tr><td colSpan={5} className="muted">No students yet.</td></tr>}
            {students.map((s) => (
              <tr key={s.id}>
                <td><b>{s.full_name || "-"}</b>{s.is_active ? "" : <span className="muted small"> · disabled</span>}</td>
                <td className="mono">{s.username}</td>
                <td>{s.contact_email || "-"}</td>
                <td>{relativeTime(s.last_login_at)}</td>
                <td><RowActions id={s.id} active={s.is_active} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
