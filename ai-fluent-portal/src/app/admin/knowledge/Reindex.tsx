"use client";

import { useState } from "react";

export default function Reindex() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/kb/reindex", { method: "POST" });
      const json = await res.json();
      setMsg(json.ok ? { ok: true, text: `Indexed ${json.chunks} chunks.` } : { ok: false, text: json.error || "Failed." });
    } catch {
      setMsg({ ok: false, text: "Request failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row">
      <button className="btn" onClick={run} disabled={busy}>{busy ? "Indexing…" : "Re-index chatbot knowledge"}</button>
      {msg && <span className={msg.ok ? "ok" : "error"}>{msg.text}</span>}
    </div>
  );
}
