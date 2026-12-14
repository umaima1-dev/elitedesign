"use client";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

interface S { id: string; name: string; domain: string; kind: string; approved: boolean; approved_by: string | null; approved_at: string | null; approval_note: string | null; active: boolean; export_reference: boolean; scrape_allowed?: boolean; scrape_note?: string | null }

function Page() {
  const [rows, setRows] = useState<S[]>([]);
  const [f, setF] = useState({ name: "", domain: "", kind: "forum", terms_url: "" });
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => { try { setRows(await api<S[]>("/api/sources")); } catch (e) { setMsg((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try { await api("/api/sources", { method: "POST", body: JSON.stringify({ ...f, terms_url: f.terms_url || undefined }) }); setF({ name: "", domain: "", kind: "forum", terms_url: "" }); load(); }
    catch (er) { setMsg((er as Error).message); }
  }
  async function approve(s: S) {
    const note = window.prompt("How was this source approved? (terms review, written permission, API or feed)");
    if (!note) return;
    try { await api(`/api/sources/${s.id}`, { method: "PATCH", body: JSON.stringify({ approved: true, approval_note: note }) }); load(); } catch (e) { setMsg((e as Error).message); }
  }
  async function patch(s: S, body: object) { try { await api(`/api/sources/${s.id}`, { method: "PATCH", body: JSON.stringify(body) }); load(); } catch (e) { setMsg((e as Error).message); } }
  return (
    <>
      <h1>Sources</h1>
      <p className="muted">Nothing is collected from a source until an admin records how it was approved. Results from any other website are discarded.</p>
      <form className="card row" onSubmit={add}>
        <input className="grow" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input className="grow" placeholder="domain.com" value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value })} required />
        <select style={{ width: 130 }} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{["website", "forum", "social", "manual"].map((k) => <option key={k}>{k}</option>)}</select>
        <input className="grow" placeholder="Terms URL (optional)" value={f.terms_url} onChange={(e) => setF({ ...f, terms_url: e.target.value })} />
        <button>Add (admin)</button>
      </form>
      {msg && <p className="err">{msg}</p>}
      <table><thead><tr><th>Source</th><th>Kind</th><th>Approval</th><th /></tr></thead><tbody>
        {rows.map((s) => (
          <tr key={s.id}>
            <td><b>{s.name}</b><br /><span className="muted">{s.domain}</span></td><td>{s.kind}</td>
            <td>{s.approved ? <><span className="badge qualified">approved</span><br /><span className="muted">{s.approved_by} · {s.approved_at?.slice(0, 10)}<br />{s.approval_note}</span></> : <span className="badge review">not approved</span>}</td>
            <td className="row">
              {!s.approved ? <button className="good" onClick={() => approve(s)}>Approve</button> : <button className="alt" onClick={() => patch(s, { approved: false })}>Withdraw</button>}
              {s.approved && (s.scrape_allowed
                ? <button className="alt" onClick={() => patch(s, { scrape_allowed: false })}>Stop automated reading</button>
                : <button className="alt" onClick={() => { const n = window.prompt("Which terms/robots.txt review allows automated reading of public pages?"); if (n) patch(s, { scrape_allowed: true, scrape_note: n }); }}>Allow automated reading</button>)}
              <button className="alt" onClick={() => patch(s, { active: !s.active })}>{s.active ? "Pause" : "Resume"}</button>
              <button className="alt" onClick={() => patch(s, { export_reference: !s.export_reference })}>{s.export_reference ? "Hide post link in export" : "Show post link in export"}</button>
            </td>
          </tr>
        ))}
      </tbody></table>
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
