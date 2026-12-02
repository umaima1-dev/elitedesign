"use client";

import { useEffect, useRef, useState } from "react";
import { BotAvatar, CloseIcon, SendIcon } from "@/components/icons";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = ["Where do I find my files?", "How do I ask the team a question?", "How is a day marked complete?", "Where is the calendar?"];

export default function ChatWidget({ firstName }: { firstName: string }) {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const end = useRef<HTMLDivElement>(null);

  // Pop-up greeting a few seconds after the page loads, once per browser tab.
  useEffect(() => {
    try {
      if (sessionStorage.getItem("aif-teaser")) return;
    } catch {}
    const t = setTimeout(() => {
      setTeaser(true);
      try {
        sessionStorage.setItem("aif-teaser", "1");
      } catch {}
    }, 3500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, open, busy]);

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
        body: JSON.stringify({ messages: next }),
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
      {!open && teaser && (
        <div className="bot-teaser" role="status">
          <button className="bot-teaser-x" aria-label="Dismiss" onClick={() => setTeaser(false)}>
            <CloseIcon width={14} height={14} />
          </button>
          <b>Hi {firstName}! 👋</b>
          <span>I&apos;m your AI assistant. How can I help you?</span>
        </div>
      )}

      {!open && (
        <button
          className="bot-launcher"
          onClick={() => {
            setOpen(true);
            setTeaser(false);
          }}
          aria-label="Open AI assistant"
        >
          <BotAvatar size={40} />
          <span>
            <b>Ask AI assistant</b>
            <small>Online · replies instantly</small>
          </span>
        </button>
      )}

      {open && (
        <section className="bot" role="dialog" aria-label="AI assistant">
          <header>
            <BotAvatar size={42} />
            <div>
              <b>AI Assistant</b>
              <small>
                <i className="live" /> Online · knows this portal inside out
              </small>
            </div>
            <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Close">
              <CloseIcon />
            </button>
          </header>

          <div className="bot-body">
            <div className="bot-row">
              <BotAvatar size={28} />
              <div className="bot-msg">
                Hi {firstName}! I&apos;m your AI assistant. How can I help you today? I can show you where anything lives and how the portal works.
              </div>
            </div>
            {msgs.length === 0 && (
              <div className="bot-chips">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "assistant" ? (
                <div className="bot-row" key={i}>
                  <BotAvatar size={28} />
                  <div className="bot-msg">{m.content}</div>
                </div>
              ) : (
                <div className="bot-me" key={i}>
                  {m.content}
                </div>
              ),
            )}
            {busy && (
              <div className="bot-row">
                <BotAvatar size={28} />
                <div className="bot-msg typing">
                  <i /> <i /> <i />
                </div>
              </div>
            )}
            <div ref={end} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask me anything about the portal…" maxLength={500} />
            <button className="bot-send" disabled={busy || !input.trim()} aria-label="Send">
              <SendIcon />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
