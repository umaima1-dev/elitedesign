import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getNavData } from "@/lib/nav-data";
import { supabaseServer } from "@/lib/supabase/server";
import { addDays, courseStart, dayDate, iso, parseIso } from "@/lib/calendar";
import { ChevronIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function CalendarPage({ searchParams }: { searchParams: { m?: string } }) {
  const { user, profile } = await requireUser();
  const nav = await getNavData(user.id, profile.role === "admin");
  const sb = supabaseServer();
  const start = await courseStart(sb, profile.created_at);

  const now = new Date();
  const m = /^\d{4}-\d{2}$/.test(searchParams.m ?? "") ? searchParams.m! : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [y, mo] = m.split("-").map(Number);
  const first = new Date(y, mo - 1, 1);
  const gridStart = addDays(first, -((first.getDay() + 6) % 7)); // Monday first
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const { data: events } = await sb
    .from("events")
    .select("*")
    .gte("event_date", iso(cells[0]))
    .lte("event_date", iso(cells[41]));

  const lessonByDate = new Map<string, (typeof nav.lessons)[number]>();
  nav.lessons.forEach((l) => lessonByDate.set(iso(dayDate(start, l.day)), l));
  const eventsByDate = new Map<string, NonNullable<typeof events>>();
  (events ?? []).forEach((e) => eventsByDate.set(e.event_date, [...(eventsByDate.get(e.event_date) ?? []), e]));

  const prev = iso(new Date(y, mo - 2, 1)).slice(0, 7);
  const nextM = iso(new Date(y, mo, 1)).slice(0, 7);
  const today = iso(now);
  const title = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const end = dayDate(start, nav.lessons.length || 14);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Calendar</p>
        <h1>
          Your <i>schedule</i>
        </h1>
        <p className="lead">
          Suggested pace: one day at a time, starting {start.toLocaleDateString("en-US", { month: "long", day: "numeric" })} and finishing {end.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. Everything is recorded, so move at your own speed.
        </p>
      </header>

      <div className="cal-bar">
        <h2 className="serif">{title}</h2>
        <div className="row">
          <Link className="btn btn-ghost btn-sm" href={`/calendar?m=${prev}`}>
            ← Prev
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/calendar">
            Today
          </Link>
          <Link className="btn btn-ghost btn-sm" href={`/calendar?m=${nextM}`}>
            Next →
          </Link>
        </div>
      </div>

      <div className="cal">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-h">
            {w}
          </div>
        ))}
        {cells.map((d) => {
          const key = iso(d);
          const l = lessonByDate.get(key);
          const ev = eventsByDate.get(key) ?? [];
          const out = d.getMonth() !== mo - 1;
          return (
            <div key={key} className={`cal-c ${out ? "out" : ""} ${key === today ? "today" : ""}`}>
              <span className="cal-d">{d.getDate()}</span>
              {l && (
                <Link href={`/lesson/${l.day}`} className={`cal-lesson ${l.locked ? "locked" : l.status}`}>
                  <b>Day {l.day}</b>
                  <span>{l.title}</span>
                </Link>
              )}
              {ev.map((e) => (
                <a key={e.id} className="cal-event" href={e.url || undefined} target={e.url ? "_blank" : undefined} rel="noopener noreferrer" title={e.description ?? ""}>
                  {e.event_time ? <b>{e.event_time}</b> : null} {e.title}
                </a>
              ))}
            </div>
          );
        })}
      </div>

      <div className="segkey" style={{ marginTop: 14 }}>
        <span><i className="k complete" /> Day complete</span>
        <span><i className="k partial" /> In progress</span>
        <span><i className="k todo" /> Not started</span>
        <span><i className="k event" /> Live call / event</span>
        {nav.schedule.dripOn && <span><i className="k lock" /> Opens later</span>}
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>
        Want to see a day&apos;s files? <Link className="textlink" href="/resources">Open the resource library <ChevronIcon width={14} height={14} /></Link>
      </p>
      <div style={{ height: 90 }} />
    </>
  );
}
