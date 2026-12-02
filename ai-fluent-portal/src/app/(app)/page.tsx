import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS, TRACKS } from "@/lib/curriculum";
import { setTrack } from "./actions";
import type { HomeLink, Lesson, Progress } from "@/lib/types";

export const dynamic = "force-dynamic";

function Ring({ pct, done, total }: { pct: number; done: number; total: number }) {
  const r = 58;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" aria-label={`${done} of ${total} lessons complete`}>
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="12" />
        <circle cx="70" cy="70" r={r} fill="none" stroke="#ffb285" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <div className="ring-label">
        <b>{pct}%</b>
        <span>
          {done}/{total} done
        </span>
      </div>
    </div>
  );
}

export default async function Dashboard() {
  const { user, profile } = await requireUser();
  const sb = supabaseServer();
  const [{ data: lessonsRaw }, { data: progressRaw }, { data: linksRaw }] = await Promise.all([
    sb.from("lessons").select("*").eq("published", true).order("day"),
    sb.from("progress").select("*").eq("user_id", user.id),
    sb.from("home_links").select("*").order("sort"),
  ]);
  const lessons = (lessonsRaw ?? []) as Lesson[];
  const links = (linksRaw ?? []) as HomeLink[];
  const prog = new Map<number, Progress>(((progressRaw ?? []) as Progress[]).map((p) => [p.lesson_id, p]));
  const isComplete = (l: Lesson) => !!(prog.get(l.id)?.video_done && prog.get(l.id)?.task_done);

  const done = lessons.filter(isComplete).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const next = lessons.find((l) => !isComplete(l));
  const firstName = (profile.full_name || profile.username).split(" ")[0];

  return (
    <>
      <section className="hero">
        <div>
          <span className="chip">{done === lessons.length && lessons.length ? "You did it" : "Your dashboard"}</span>
          <h1>
            Hi {firstName}, let&apos;s get <em>AI Fluent</em>.
          </h1>
          <p>
            {next
              ? `Up next: Day ${next.day}, ${next.title}. Plan on 45 to 60 minutes.`
              : "Every lesson is complete. Your files stay yours for life."}
          </p>
          {next && (
            <Link className="btn btn-peach" href={`/lesson/${next.day}`}>
              {done === 0 ? "Start Day 1" : `Continue with Day ${next.day}`} →
            </Link>
          )}
        </div>
        <Ring pct={pct} done={done} total={lessons.length} />
      </section>

      <section className="tiles">
        {links.map((l) => {
          const live = !!l.url && l.url !== "#";
          return (
            <a key={l.id} className={`tile ${live ? "" : "off"}`} href={live ? l.url! : undefined} target="_blank" rel="noopener noreferrer">
              <span className="arrow">↗</span>
              <h3>{l.title}</h3>
              <span className="muted small">{live ? l.description : "Coming soon"}</span>
            </a>
          );
        })}
      </section>

      <section className="tracks">
        <span className="small muted">Your track:</span>
        <form action={setTrack}>
          {TRACKS.map((t) => (
            <button key={t.id} name="track" value={t.id} className={`track ${profile.track === t.id ? "on" : ""}`} title={t.blurb}>
              {t.label}
            </button>
          ))}
        </form>
      </section>

      {SECTIONS.map((s, i) => {
        const items = lessons.filter((l) => l.day >= s.from && l.day <= s.to);
        if (!items.length) return null;
        return (
          <section key={s.name}>
            <div className="section-head">
              <h2>{s.name}</h2>
              <span>
                Section {i + 1} · Days {String(s.from).padStart(2, "0")} to {String(s.to).padStart(2, "0")}
              </span>
            </div>
            <div className="lessons">
              {items.map((l) => {
                const p = prog.get(l.id);
                return (
                  <Link key={l.id} href={`/lesson/${l.day}`} className={`lesson-card ${isComplete(l) ? "complete" : ""}`}>
                    <div className="day">
                      <small>DAY</small>
                      <b>{isComplete(l) ? "✓" : String(l.day).padStart(2, "0")}</b>
                    </div>
                    <div>
                      <h3>{l.title}</h3>
                      <p>{l.summary}</p>
                      <div className="pills">
                        <span className={`pill ${p?.video_done ? "on" : ""}`}>{p?.video_done ? "Watched" : "Video"}</span>
                        <span className={`pill ${p?.task_done ? "on" : ""}`}>{p?.task_done ? "Task done" : "Task"}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
      <div style={{ height: 80 }} />
    </>
  );
}
