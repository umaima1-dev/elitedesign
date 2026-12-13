"use client";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

interface T { id: string; name: string; region: string; queries: string[]; active: boolean; last_collected_at: string | null }

function Page() {
  const [rows, setRows] = useState<T[]>([]);
  const [f, setF] = useState({ name: "", region: "UAE", queries: "" });
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => { try { setRows(await api<T[]>("/api/targets")); } catch (e) { setMsg((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try { await api("/api/targets", { method: "POST", body: JSON.stringify({ ...f, queries: f.queries.split("\n").map((s) => s.trim()).filter(Boolean) }) }); setF({ name: "", region: "UAE", queries: "" }); load(); }
    catch (er) { setMsg((er as Error).message); }
  }
  async function toggle(t: T) { try { await api(`/api/targets/${t.id}`, { method: "PATCH", body: JSON.stringify({ active: !t.active }) }); load(); } catch (e) { setMsg((e as Error).message); } }
  return (
    <>
      <h1>Targets</h1>
      <p className="muted">Each run picks the least recently used targets and rotates through their search phrases, to stay inside the free search quotas.</p>
      <form className="card" onSubmit={add}>
        <div className="row"><input className="grow" placeholder="Target name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          <select style={{ width: 120 }} value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}>{["UAE", "GCC", "UK", "US", "AU", "CROSS"].map((r) => <option key={r}>{r}</option>)}</select></div>
        <label>Search phrases (one per line)</label><textarea value={f.queries} onChange={(e) => setF({ ...f, queries: e.target.value })} required />
        <p><button>Add target (admin)</button></p>
      </form>
      {msg && <p className="err">{msg}</p>}
      {rows.map((t) => (
        <div className="card" key={t.id}>
          <div className="row"><b>{t.name}</b><span className="badge">{t.region}</span><span className="muted grow">last run {t.last_collected_at?.slice(0, 16).replace("T", " ") ?? "never"}</span>
            <button className="alt" onClick={() => toggle(t)}>{t.active ? "Pause" : "Resume"}</button></div>
          <ul>{t.queries.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      ))}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
