"use client";

import { useState } from "react";

type Q = { id: string; message: string; created_at: string };

export default function AskForm({ lessonId, day, initial }: { lessonId: number; day: number; initial: Q[] }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [sent, setSent] = useState<Q[]>(initial);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || text.trim().length < 3) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, message: text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not send.");
      setSent([{ id: crypto.randomUUID(), message: text.trim(), created_at: new Date().toISOString() }, ...sent]);
      setText("");
      setNote({ ok: true, text: "Sent to the team. We will get back to you directly." });
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <h2>Ask the team</h2>
      <p className="muted small" style={{ marginTop: -4 }}>
        Stuck on Day {day}? Your question goes privately to the team, labelled with your username and this lesson.
      </p>
      <form onSubmit={submit}>
        <label className="field">
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you need help with?" maxLength={3000} />
        </label>
        <div className="row">
          <button className="btn" disabled={busy}>
            {busy ? "Sending…" : "Send question"}
          </button>
          {note && <span className={note.ok ? "ok small" : "error"}>{note.text}</span>}
        </div>
      </form>
      {sent.length > 0 && (
        <div className="history">
          {sent.slice(0, 5).map((q) => (
            <div className="bubble" key={q.id}>
              {q.message}
              <small>Sent {new Date(q.created_at).toLocaleString()}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
