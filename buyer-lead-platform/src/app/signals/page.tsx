"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

interface S { id: string; url: string; source_domain: string; area: string | null; property_type: string | null; bedrooms: number | null; budget_min: number | null; budget_max: number | null; currency: string | null; timeline: string | null; last_seen_at: string }
const fmt = (n: number | null) => (n == null ? "" : n.toLocaleString("en-US"));

function Page() {
  const [rows, setRows] = useState<S[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => { api<S[]>("/api/signals").then(setRows).catch((e) => setMsg((e as Error).message)); }, []);
  return (
    <>
      <h1>Demand signals</h1>
      <p className="muted">Anonymous buyer requirements read from approved public pages. They have no name, phone or email, so they are not leads and are never exported. Use them to see what buyers want and where to focus campaigns on the buyer form.</p>
      {msg && <p className="err">{msg}</p>}
      <table><thead><tr><th>Area</th><th>Type</th><th>Beds</th><th>Budget</th><th>Timeline</th><th>Last seen</th><th>Source</th></tr></thead><tbody>
        {rows.map((s) => (
          <tr key={s.id}><td>{s.area}</td><td>{s.property_type}</td><td>{s.bedrooms}</td>
            <td>{s.currency} {s.budget_min ? `${fmt(s.budget_min)} – ` : "up to "}{fmt(s.budget_max)}</td>
            <td>{s.timeline}</td><td>{s.last_seen_at.slice(0, 10)}</td><td><a href={s.url} target="_blank" rel="noreferrer">{s.source_domain}</a></td></tr>
        ))}
      </tbody></table>
      {!rows.length && !msg && <p className="muted">Nothing yet. Approve a source, tick “automated reading allowed”, then run the pipeline.</p>}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
