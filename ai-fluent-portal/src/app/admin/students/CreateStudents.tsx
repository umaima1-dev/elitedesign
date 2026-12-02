"use client";

import { useFormState, useFormStatus } from "react-dom";
import { createStudents, type CreateState } from "../actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Creating…" : "Create accounts"}</button>;
}

export default function CreateStudents() {
  const [state, action] = useFormState<CreateState, FormData>(createStudents, {});

  function downloadCsv() {
    const lines = ["name,username,password,status", ...(state.rows ?? []).map((r) => [r.full_name, r.username, r.password, r.error ?? "created"].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "new-students.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="panel">
      <h2>Add students</h2>
      <form action={action}>
        <div className="grid-2">
          <label className="field"><span>Full name</span><input name="full_name" placeholder="Ginna Tassanelli" /></label>
          <label className="field"><span>Username (optional)</span><input name="username" placeholder="ginna.t" autoCapitalize="none" /></label>
        </div>
        <label className="field"><span>Email for replies (optional)</span><input name="contact_email" type="email" /></label>
        <label className="field">
          <span>Or bulk import: one student per line as <code>name, username, email</code> (username and email optional)</span>
          <textarea name="bulk" placeholder={"Ginna Tassanelli, ginna.t, ginna@example.com\nChelsea Fournier"} />
        </label>
        {state.error && <p className="error">{state.error}</p>}
        <Submit />
      </form>

      {state.rows && (
        <div style={{ marginTop: 18 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <b>Save these now. Passwords are not shown again.</b>
            <button className="btn btn-ghost btn-sm" onClick={downloadCsv} type="button">Download CSV</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Username</th><th>Password</th><th>Status</th></tr></thead>
              <tbody>
                {state.rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.full_name}</td>
                    <td className="mono">{r.username}</td>
                    <td className="mono">{r.password}</td>
                    <td className={r.error ? "error" : "ok"}>{r.error ?? "Created"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
