import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getNavData } from "@/lib/nav-data";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS, TRACKS } from "@/lib/curriculum";
import { courseStart, dayDate, fmtShort, iso } from "@/lib/calendar";
import { ArrowIcon, CheckIcon, ChevronIcon, ExternalIcon } from "@/components/icons";
import { setTrack } from "./actions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { user, profile } = await requireUser();
  const nav = await getNavData(user.id);
  const sb = supabaseServer();
  const start = await courseStart(sb, profile.created_at);
  const today = iso(new Date());
  const { data: events } = await sb.from("events").select("*").gte("event_date", today).order("event_date").limit(3);
  const { count: fileCount } = await sb.from("resources").select("id", { count: "exact", head: true });

  const next = nav.lessons.find((l) => l.status !== "complete");
  const first = (profile.full_name || profile.username).split(" ")[0];
  const finished = nav.total > 0 && nav.done === nav.total;

  // Upcoming schedule: next 3 lesson dates that are not done + admin events.
  const upcoming = [
    ...nav.lessons
      .filter((l) => l.status !== "complete")
      .slice(0, 3)
      .map((l) => ({ key: `d${l.day}`, date: iso(dayDate(start, l.day)), title: `Day ${l.day}: ${l.title}`, href: `/lesson/${l.day}`, kind: "lesson" as const })),
    ...(events ?? []).map((e) => ({ key: e.id, date: e.event_date as string, title: e.title as string, href: (e.url as string) || "/calendar", kind: "event" as const })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">AI Fluent · your dashboard</p>
        <h1>
          {finished ? (
            <>
              You are <i>AI Fluent</i>, {first}.
            </>
          ) : (
            <>
              Let&apos;s <i>build</i> something today, {first}.
            </>
          )}
        </h1>
      </header>

      {/* Big progress */}
      <section className="progress-card">
        <div className="progress-top">
          <div className="progress-num">
            <b className="serif">{nav.pct}</b>
            <span>%</span>
          </div>
          <div className="progress-meta">
            <p className="progress-title">
              {nav.done} of {nav.total} days complete
            </p>
            <p className="muted">
              {nav.videos} videos watched · {nav.tasks} tasks done
            </p>
          </div>
          {next && (
            <Link href={`/lesson/${next.day}`} className="btn btn-lg">
              {nav.done === 0 && !next.video && !next.task ? "Start Day 1" : `Continue Day ${next.day}`} <ArrowIcon width={18} height={18} />
            </Link>
          )}
        </div>

        <div className="segbar" role="progressbar" aria-valuenow={nav.pct} aria-valuemin={0} aria-valuemax={100}>
          {nav.lessons.map((l) => (
            <Link key={l.id} href={`/lesson/${l.day}`} className={`seg ${l.status}`} title={`Day ${l.day}: ${l.title}`}>
              <i />
              <span>{l.day}</span>
            </Link>
          ))}
        </div>
        <div className="segkey">
          <span><i className="k complete" /> Complete</span>
          <span><i className="k partial" /> In progress</span>
          <span><i className="k todo" /> Not started</span>
        </div>
      </section>

      <div className="two-col">
        {/* Up next */}
        <section className="upnext">
          <p className="eyebrow light">{finished ? "All done" : "Up next"}</p>
          {next ? (
            <>
              <h2>
                Day {next.day}: {next.title}
              </h2>
              <p>{next.summary}</p>
              <div className="pills">
                <span className={`pill ${next.video ? "on" : ""}`}>{next.video ? "Video watched" : "Watch the video"}</span>
                <span className={`pill ${next.task ? "on" : ""}`}>{next.task ? "Task done" : "Do the task"}</span>
              </div>
              <Link href={`/lesson/${next.day}`} className="btn btn-peach">
                Open Day {next.day} <ArrowIcon width={18} height={18} />
              </Link>
            </>
          ) : (
            <>
              <h2>Every lesson is complete.</h2>
              <p>Your files stay yours for life. Re-run your Day 1 time audit and see the hours you got back.</p>
            </>
          )}
        </section>

        {/* Coming up */}
        <section className="card">
          <div className="card-head">
            <h3>Coming up</h3>
            <Link href="/calendar" className="textlink">
              Calendar <ChevronIcon width={14} height={14} />
            </Link>
          </div>
          {upcoming.length === 0 && <p className="muted">Nothing scheduled yet.</p>}
          <ul className="agenda">
            {upcoming.map((u) => (
              <li key={u.key}>
                <span className={`agenda-date ${u.kind}`}>{fmtShort(u.date)}</span>
                <Link href={u.href}>{u.title}</Link>
              </li>
            ))}
          </ul>
          <Link href="/resources" className="agenda-lib">
            <span>
              <b>Resource library</b>
              <small>{fileCount ?? 0} files, prompts and Skills across all days</small>
            </span>
            <ChevronIcon />
          </Link>
        </section>
      </div>

      {/* Dashboards */}
      <section>
        <div className="section-head">
          <h2>
            Your <i>dashboards</i>
          </h2>
          <span>Everything that came with AI Fluent</span>
        </div>
        <div className="tools">
          {nav.links.map((l, i) => {
            const live = !!l.url && l.url !== "#";
            const inner = (
              <>
                <span className="tool-no">{String(i + 1).padStart(2, "0")}</span>
                <h3>{l.title}</h3>
                <p>{l.description}</p>
                <span className="tool-cta">{live ? <>Open <ExternalIcon width={15} height={15} /></> : "Coming soon"}</span>
              </>
            );
            return live ? (
              <a key={l.id} className="tool" href={l.url!} target="_blank" rel="noopener noreferrer">
                {inner}
              </a>
            ) : (
              <div key={l.id} className="tool off">
                {inner}
              </div>
            );
          })}
        </div>
      </section>

      {/* Track */}
      <section className="track-row">
        <span className="eyebrow">Your track</span>
        <form action={setTrack}>
          {TRACKS.map((t) => (
            <button key={t.id} name="track" value={t.id} className={`track ${profile.track === t.id ? "on" : ""}`} title={t.blurb}>
              {t.label}
            </button>
          ))}
        </form>
      </section>

      {/* Days */}
      {SECTIONS.map((s, i) => {
        const items = nav.lessons.filter((l) => l.day >= s.from && l.day <= s.to);
        if (!items.length) return null;
        return (
          <section key={s.name}>
            <div className="section-head">
              <h2>{s.name}</h2>
              <span>
                Section {i + 1} · Days {s.from} to {s.to}
              </span>
            </div>
            <div className="daylist">
              {items.map((l) => (
                <Link key={l.id} href={`/lesson/${l.day}`} className={`dayrow ${l.status}`}>
                  <span className="dayno serif">{l.status === "complete" ? <CheckIcon width={22} height={22} /> : String(l.day).padStart(2, "0")}</span>
                  <span className="daytxt">
                    <b>{l.title}</b>
                    <small>{l.summary}</small>
                  </span>
                  <span className="pills">
                    <span className={`pill ${l.video ? "on" : ""}`}>{l.video ? "Watched" : "Video"}</span>
                    <span className={`pill ${l.task ? "on" : ""}`}>{l.task ? "Done" : "Task"}</span>
                  </span>
                  <ChevronIcon />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      <div style={{ height: 90 }} />
    </>
  );
}
