"use client";
import { useState } from "react";
import { CONSENT_TEXT } from "@/lib/consent";

export default function Buy() {
  const [f, setF] = useState({ name: "", phone: "", email: "", market_country: "AE", market_city: "", property_type: "", budget_min: "", budget_max: "", currency: "AED", timeline: "", requirement: "", consent: false, website: "" });
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  const set = (k: string, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setState("busy"); setErr("");
    const body = { ...f, budget_min: f.budget_min || undefined, budget_max: f.budget_max || undefined, property_type: f.property_type || undefined, name: f.name || undefined, phone: f.phone || undefined, email: f.email || undefined, market_city: f.market_city || undefined, timeline: f.timeline || undefined };
    const r = await fetch("/api/buyer-form", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) setState("done");
    else { setErr(((await r.json().catch(() => ({}))) as { error?: string }).error || "Something went wrong"); setState("error"); }
  }
  if (state === "done") return <div className="card center"><h1>Thank you</h1><p>Your enquiry has been received. A property professional will contact you.</p></div>;
  return (
    <form className="card center" style={{ maxWidth: 560 }} onSubmit={submit}>
      <h1>Tell us what you want to buy</h1>
      <label>Name (optional)</label><input value={f.name} onChange={(e) => set("name", e.target.value)} />
      <div className="row"><div className="grow"><label>Phone (with country code)</label><input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+971…" /></div>
        <div className="grow"><label>Email</label><input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></div></div>
      <div className="row"><div className="grow"><label>Where do you want to buy?</label>
        <select value={f.market_country} onChange={(e) => set("market_country", e.target.value)}>{[["AE", "UAE"], ["SA", "Saudi Arabia"], ["QA", "Qatar"], ["KW", "Kuwait"], ["BH", "Bahrain"], ["OM", "Oman"], ["GB", "United Kingdom"], ["US", "United States"], ["AU", "Australia"]].map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
        <div className="grow"><label>City or area</label><input value={f.market_city} onChange={(e) => set("market_city", e.target.value)} /></div></div>
      <div className="row"><div className="grow"><label>Property type</label><select value={f.property_type} onChange={(e) => set("property_type", e.target.value)}><option value="">Any</option>{["apartment", "villa", "townhouse", "penthouse", "land", "office", "commercial", "other"].map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="grow"><label>Timeline</label><input value={f.timeline} onChange={(e) => set("timeline", e.target.value)} placeholder="e.g. within 3 months" /></div></div>
      <div className="row"><div className="grow"><label>Budget from</label><input inputMode="numeric" value={f.budget_min} onChange={(e) => set("budget_min", e.target.value)} /></div>
        <div className="grow"><label>Budget to</label><input inputMode="numeric" value={f.budget_max} onChange={(e) => set("budget_max", e.target.value)} /></div>
        <div style={{ width: 90 }}><label>Currency</label><input value={f.currency} maxLength={3} onChange={(e) => set("currency", e.target.value.toUpperCase())} /></div></div>
      <label>What are you looking for?</label><textarea value={f.requirement} onChange={(e) => set("requirement", e.target.value)} required minLength={10} />
      <input tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: "-9999px" }} value={f.website} onChange={(e) => set("website", e.target.value)} />
      <label style={{ fontWeight: 400 }}><input type="checkbox" style={{ width: "auto", marginRight: 8 }} checked={f.consent} onChange={(e) => set("consent", e.target.checked)} required />{CONSENT_TEXT}</label>
      {err && <p className="err">{err}</p>}
      <p><button disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send enquiry"}</button></p>
    </form>
  );
}
