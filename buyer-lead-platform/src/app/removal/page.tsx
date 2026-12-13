"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import { api } from "@/lib/client";

function Page() {
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try {
      const r = await api<{ anonymised: number }>("/api/removal", { method: "POST", body: JSON.stringify({ phone: phone || undefined, email: email || undefined, note: note || undefined }) });
      setMsg(`Done. ${r.anonymised} lead(s) were anonymised and this contact is blocked from coming back.`);
    } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <>
      <h1>Removal request</h1>
      <p className="muted">When a buyer asks for their data to be removed. Their leads are anonymised and the number or email is blocked from future collection.</p>
      <form className="card" onSubmit={go}>
        <label>Phone (with country code)</label><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971501234567" />
        <label>Email</label><input value={email} onChange={(e) => setEmail(e.target.value)} />
        <label>Note</label><input value={note} onChange={(e) => setNote(e.target.value)} />
        <p><button className="bad">Remove data</button></p>
      </form>
      {msg && <p>{msg}</p>}
    </>
  );
}
export default function P() { return <Shell><Page /></Shell>; }
