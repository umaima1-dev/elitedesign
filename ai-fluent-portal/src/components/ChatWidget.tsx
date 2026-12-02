"use client";

import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = ["Where do I find the files for a lesson?", "How do I ask the team a question?", "How does a lesson get marked complete?"];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "assistant", content: "Hi! I can show you where things live in the portal and how it all works. What are you looking for?" },
  ]);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Skip the canned greeting; send real turns only.
        body: JSON.stringify({ messages: next.slice(1) }),
      });
      const json = await res.json();
      setMsgs([...next, { role: "assistant", content: json.reply || json.error || "Something went wrong." }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "I could not connect. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="chat-fab" aria-label="Open help chat" onClick={() => setOpen((o) => !o)}>
        {open ? "×" : "?"}
      </button>
      {open && (
        <div className="chat" role="dialog" aria-label="Portal help">
          <header>
            <div>
              <b>Portal helper</b>
              <small>Ask where anything lives</small>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </header>
          <div className="chat-msgs">
            {msgs.map((m, i) => (
              <div key={i} className={`msg ${m.role === "user" ? "me" : "bot"}`}>
                {m.content}
              </div>
            ))}
            {busy && <div className="msg bot">Thinking…</div>}
            <div ref={end} />
          </div>
          {msgs.length === 1 && (
            <div className="suggest">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" maxLength={500} />
            <button className="btn btn-sm" disabled={busy}>
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
