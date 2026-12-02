import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, iso, parseIso } from "@/lib/calendar";

export type Schedule = {
  /** True when a start date is set; Day N then opens on start + N - 1. */
  dripOn: boolean;
  start: Date | null;
  tz: string;
  /** Today's date (yyyy-mm-dd) in the portal timezone. */
  today: string;
};

export async function getSchedule(sb: SupabaseClient): Promise<Schedule> {
  const { data } = await sb.from("settings").select("key,value").in("key", ["start_date", "timezone"]);
  const m = new Map<string, string>((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
  const tz = m.get("timezone") || process.env.PORTAL_TIMEZONE || "Asia/Dubai";
  const sd = m.get("start_date");
  const start = sd && /^\d{4}-\d{2}-\d{2}$/.test(sd) ? parseIso(sd) : null;
  let today: string;
  try {
    today = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    today = iso(new Date());
  }
  return { dripOn: !!start, start, tz, today };
}

/** yyyy-mm-dd the day opens, or null when drip is off. */
export function unlockIso(s: Schedule, day: number): string | null {
  return s.start ? iso(addDays(s.start, day - 1)) : null;
}

export function isUnlocked(s: Schedule, day: number, isAdmin = false): boolean {
  if (isAdmin || !s.start) return true;
  return s.today >= iso(addDays(s.start, day - 1));
}

export function fmtLong(isoDate: string): string {
  return parseIso(isoDate).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}
