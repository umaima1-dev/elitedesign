import { supabaseAdmin } from "@/lib/supabase/admin";
import { addEvent, deleteEvent, saveStartDate } from "../actions";
import { fmtShort } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export default async function CalendarAdmin() {
  const sb = supabaseAdmin();
  const [{ data: st }, { data: events }] = await Promise.all([
    sb.from("settings").select("key,value").in("key", ["start_date", "timezone"]),
    sb.from("events").select("*").order("event_date"),
  ]);
  const startVal = st?.find((r) => r.key === "start_date")?.value ?? "";
  const tzVal = st?.find((r) => r.key === "timezone")?.value ?? "Asia/Dubai";
  return (
    <>
      <h1>Calendar and unlocking</h1>

      <form action={saveStartDate} className="panel">
        <h2>Course start date (drip unlock)</h2>
        <p className="muted small">
          Day 1 opens on this date, Day 2 the next day, and so on. Students only see the video, task and files of days that have opened, and earlier days stay open. Admins always see everything.
          Clear the date to switch the drip off and unlock all 14 days at once.
        </p>
        <div className="row">
          <label className="field" style={{ margin: 0 }}><span>Start date (Day 1)</span><input type="date" name="start_date" defaultValue={startVal} /></label>
          <label className="field" style={{ margin: 0 }}><span>Timezone for the daily unlock</span><input name="timezone" defaultValue={tzVal} placeholder="Asia/Dubai" /></label>
          <button className="btn" style={{ alignSelf: "flex-end" }}>Save</button>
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
