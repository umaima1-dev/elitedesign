"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api, download } from "@/lib/client";

function Page() {
  const [count, setCount] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => api<{ count: number }>("/api/export?dry=1").then((r) => setCount(r.count)).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  async function get(fmt: "csv" | "xlsx") {
    setMsg("");
    try { await download(`/api/export?format=${fmt}`, `buyer-leads.${fmt}`); setMsg("Downloaded. Those leads are now marked as exported and will not be sent again."); load(); }
    catch (e) { setMsg((e as Error).message); }
  }
  return (
    <>
      <h1>Export</h1>
      <p className="muted">Approved leads only: qualified leads, and review leads a staff member approved. A lead that was exported once is never exported again.</p>
      <div className="card"><div className="stat" style={{ border: 0 }}><b>{count ?? "–"}</b><span className="muted">leads ready to export</span></div>
        <div className="row"><button disabled={!count} onClick={() => get("csv")}>Download CSV</button><button className="alt" disabled={!count} onClick={() => get("xlsx")}>Download Excel</button></div></div>
      {msg && <p>{msg}</p>}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
