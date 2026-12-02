import { supabaseAdmin } from "@/lib/supabase/admin";
import { addEvent, deleteEvent, saveStartDate } from "../actions";
import { fmtShort } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export default async function CalendarAdmin() {
  const sb = supabaseAdmin();
  const [{ data: s }, { data: events }] = await Promise.all([
    sb.from("settings").select("value").eq("key", "start_date").maybeSingle(),
    sb.from("events").select("*").order("event_date"),
  ]);
  return (
    <>
      <h1>Calendar</h1>

      <form action={saveStartDate} className="panel">
        <h2>Course start date</h2>
        <p className="muted small">Day 1 lands on this date and each following day on the next date. Leave empty to start each student on the day their account was created.</p>
        <div className="row">
          <input type="date" name="start_date" defaultValue={s?.value ?? ""} className="mono" style={{ padding: 10, border: "1.5px solid var(--sand)", borderRadius: 8 }} />
          <button className="btn">Save</button>
        </div>
      </form>

      <form action={addEvent} className="panel">
        <h2>Add an event</h2>
        <p className="muted small">Live calls, Q&amp;A sessions, deadlines. Shown on every student&apos;s calendar.</p>
        <div className="grid-2">
          <label className="field"><span>Title</span><input name="title" required placeholder="Live Q&A with Umaima" /></label>
          <label className="field"><span>Date</span><input name="event_date" type="date" required /></label>
          <label className="field"><span>Time (optional)</span><input name="event_time" placeholder="3:00 PM GST" /></label>
          <label className="field"><span>Link (optional)</span><input name="url" placeholder="https://..." /></label>
        </div>
        <label className="field"><span>Description (optional)</span><input name="description" /></label>
        <button className="btn">Add event</button>
      </form>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Event</th><th>Time</th><th></th></tr></thead>
          <tbody>
            {(events ?? []).length === 0 && <tr><td colSpan={4} className="muted">No events yet.</td></tr>}
            {(events ?? []).map((e) => (
              <tr key={e.id}>
                <td>{fmtShort(e.event_date)}</td>
                <td><b>{e.title}</b>{e.description ? <><br /><span className="muted small">{e.description}</span></> : null}</td>
                <td>{e.event_time || "-"}</td>
                <td>
                  <form action={deleteEvent}>
                    <input type="hidden" name="id" value={e.id} />
                    <button className="btn btn-ghost btn-sm">Delete</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
