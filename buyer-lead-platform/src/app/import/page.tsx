"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [basis, setBasis] = useState("");
  const [out, setOut] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (!file) return;
    setBusy(true); setErr(""); setOut(null);
    const fd = new FormData(); fd.append("file", file); fd.append("basis", basis);
    try { setOut(await api("/api/import", { method: "POST", body: fd })); } catch (er) { setErr((er as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <h1>Import</h1>
      <p className="muted">CSV or Excel with columns such as: name, phone, email, requirement, market country, market city, property type, budget min, budget max, currency, timeline, source, date. Each row needs a phone or an email. Rows go through the same checks, scoring and duplicate removal as every other lead.</p>
      <form className="card" onSubmit={go}>
        <label>File (.csv or .xlsx, max 1000 rows)</label><input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
        <label>How were these details obtained? (recorded on every lead)</label>
        <textarea value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="e.g. Enquiries the buyers sent to our own website form, with consent" required minLength={10} />
        <p><button disabled={busy || !file}>{busy ? "Importing…" : "Import"}</button></p>
      </form>
      {err && <p className="err">{err}</p>}
      {out && <div className="card ok"><pre>{JSON.stringify(out, null, 2)}</pre></div>}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
