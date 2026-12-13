"use client";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

interface L {
  id: string; status: "qualified" | "review" | "rejected"; score: number; reason: string | null; decision: string | null;
  summary: string; market_country: string | null; market_city: string | null; property_type: string | null;
  budget_min: number | null; budget_max: number | null; currency: string | null; timeline: string | null;
  phone_e164: string | null; email: string | null; source_platform: string; origin: string; cross_border: boolean; created_at: string;
  score_breakdown: Record<string, number>; engine: string;
}
type Revealed = { phone: string | null; email: string | null; name: string | null; source_url: string | null };

const money = (l: L) => (l.budget_max || l.budget_min ? `${l.currency ?? ""} ${[l.budget_min, l.budget_max].filter(Boolean).map((n) => Number(n).toLocaleString()).join(" – ")}` : "—");

function Dashboard() {
  const [stats, setStats] = useState<Record<string, number>>({});
  const [tab, setTab] = useState("review");
  const [rows, setRows] = useState<L[]>([]);
  const [rev, setRev] = useState<Record<string, Revealed>>({});
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    setErr("");
    try {
      setStats(await api("/api/stats"));
      const p = new URLSearchParams({ status: tab, limit: "100" });
      if (tab === "review") p.set("decision", "none");
      if (q) p.set("q", q);
      setRows(await api<L[]>(`/api/leads?${p}`));
    } catch (e) { setErr((e as Error).message); }
  }, [tab, q]);
  useEffect(() => { load(); }, [load]);
  async function decide(id: string, decision: "approved" | "rejected") {
    try { await api(`/api/leads/${id}`, { method: "PATCH", body: JSON.stringify({ decision }) }); load(); } catch (e) { setErr((e as Error).message); }
  }
  async function reveal(id: string) {
    try { const r = await api<Revealed>(`/api/leads/${id}/reveal`, { method: "POST" }); setRev((s) => ({ ...s, [id]: r })); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <>
      <h1>Leads</h1>
      <div className="stats">
        {([["Waiting for review", stats.review], ["Qualified", stats.qualified], ["Rejected", stats.rejected], ["Ready to export", stats.deliverable], ["Exported", stats.exported], ["Posts to process", stats.raw_new]] as const).map(([t, n]) => (
          <div className="stat" key={t}><b>{n ?? "–"}</b><span className="muted">{t}</span></div>
        ))}
      </div>
      <div className="tabs">
        {[["review", "Needs review"], ["qualified", "Qualified"], ["rejected", "Rejected"]].map(([k, t]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{t}</button>
        ))}
        <input style={{ maxWidth: 240, marginLeft: "auto" }} placeholder="Search summary…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err && <p className="err">{err}</p>}
      {!rows.length && <p className="muted">Nothing here.</p>}
      {rows.map((l) => {
        const r = rev[l.id];
        return (
          <div className="card" key={l.id}>
            <div className="row">
              <span className={`badge ${l.status}`}>{l.status} · {l.score}</span>
              {l.decision && <span className="badge">{l.decision}</span>}
              {l.reason && <span className="muted">reason: {l.reason.replace(/_/g, " ")}</span>}
              {l.cross_border && <span className="badge review">cross-border</span>}
              <span className="muted grow" style={{ textAlign: "right" }}>{l.source_platform} · {l.origin} · {l.created_at.slice(0, 10)}</span>
            </div>
            <p>{l.summary}</p>
            <div className="row muted">
              <span>Market: {[l.market_city, l.market_country].filter(Boolean).join(", ") || "—"}</span>
              <span>Type: {l.property_type ?? "—"}</span><span>Budget: {money(l)}</span><span>Timeline: {l.timeline ?? "—"}</span>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <span>{r ? `${r.name ?? ""} ${r.phone ?? ""} ${r.email ?? ""}` : `${l.phone_e164 ?? ""} ${l.email ?? ""}` || "no contact"}</span>
              {!r && (l.phone_e164 || l.email) && <button className="alt" onClick={() => reveal(l.id)}>Reveal contact</button>}
              {r?.source_url && <a href={r.source_url} target="_blank" rel="noreferrer">Original post</a>}
              <span className="grow" />
              {l.status !== "rejected" && l.decision !== "approved" && <button className="good" onClick={() => decide(l.id, "approved")}>Approve</button>}
              {l.decision !== "rejected" && <button className="bad" onClick={() => decide(l.id, "rejected")}>Reject</button>}
            </div>
          </div>
        );
      })}
    </>
  );
}
export default function Page() { return <Shell><Dashboard /></Shell>; }
