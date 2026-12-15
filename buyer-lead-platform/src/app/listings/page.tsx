"use client";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

interface L { id: string; source: string; url: string; title: string; price: number | null; currency: string | null; beds: number | null; baths: number | null; area_sqft: number | null; location: string | null; country: string; last_seen: string; images: string[] }
interface R { page: number; per_page: number; total: number; listings: L[] }

function Page() {
  const [data, setData] = useState<R | null>(null);
  const [f, setF] = useState({ source: "", country: "", min_price: "", max_price: "", beds: "", page: 1 });
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const q = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== 0) q.set(k, String(v)); });
    try { setData(await api<R>(`/api/listings?${q}`)); setMsg(""); } catch (e) { setMsg((e as Error).message); }
  }, [f]);
  useEffect(() => { load(); }, [load]);
  const set = (k: string, v: string) => setF({ ...f, [k]: v, page: 1 });
  return (
    <>
      <h1>Property listings</h1>
      <p className="muted">Inventory read from approved public sites. These are properties for sale, not buyer leads.</p>
      <div className="card row">
        <input placeholder="source (e.g. findyway)" value={f.source} onChange={(e) => set("source", e.target.value)} />
        <input placeholder="country (AE, SA…)" style={{ width: 120 }} value={f.country} onChange={(e) => set("country", e.target.value)} />
        <input placeholder="min price" value={f.min_price} onChange={(e) => set("min_price", e.target.value)} />
        <input placeholder="max price" value={f.max_price} onChange={(e) => set("max_price", e.target.value)} />
        <input placeholder="min beds" style={{ width: 100 }} value={f.beds} onChange={(e) => set("beds", e.target.value)} />
      </div>
      {msg && <p className="err">{msg}</p>}
      <table><thead><tr><th>Listing</th><th>Price</th><th>Beds</th><th>Baths</th><th>Area (sqft)</th><th>Location</th><th>Seen</th></tr></thead><tbody>
        {data?.listings.map((l) => (
          <tr key={l.id}>
            <td><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a><br /><span className="muted">{l.source} · {l.country}</span></td>
            <td>{l.price ? `${l.currency ?? ""} ${l.price.toLocaleString("en-US")}` : ""}</td>
            <td>{l.beds ?? ""}</td><td>{l.baths ?? ""}</td><td>{l.area_sqft?.toLocaleString("en-US") ?? ""}</td>
            <td>{l.location}</td><td>{l.last_seen.slice(0, 10)}</td>
          </tr>
        ))}
      </tbody></table>
      {data && (
        <p className="row">
          <span className="muted">{data.total} listings</span>
          <button className="alt" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</button>
          <button className="alt" disabled={f.page * data.per_page >= data.total} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button>
        </p>
      )}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
