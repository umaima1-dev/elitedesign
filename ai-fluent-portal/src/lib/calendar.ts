import type { SupabaseClient } from "@supabase/supabase-js";

/** yyyy-mm-dd in local time, no timezone drift. */
export function iso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

/** Day N of the course falls on start + (N - 1) days. */
export function dayDate(start: Date, day: number): Date {
  return addDays(start, day - 1);
}

export function fmtShort(isoDate: string): string {
  return parseIso(isoDate).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Course start date: the admin-set value in `settings`, otherwise the day the
 * student's account was created.
 */
export async function courseStart(sb: SupabaseClient, createdAt: string): Promise<Date> {
  const { data } = await sb.from("settings").select("value").eq("key", "start_date").maybeSingle();
  if (data?.value && /^\d{4}-\d{2}-\d{2}$/.test(data.value)) return parseIso(data.value);
  const c = new Date(createdAt);
  return new Date(c.getFullYear(), c.getMonth(), c.getDate());
}
