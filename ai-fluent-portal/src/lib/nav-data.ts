import { supabaseServer } from "@/lib/supabase/server";
import { getSchedule, isUnlocked, unlockIso, type Schedule } from "@/lib/schedule";
import type { HomeLink, Lesson, Progress } from "@/lib/types";

export type DayStatus = "complete" | "partial" | "todo";

export type NavData = {
  lessons: (Pick<Lesson, "id" | "day" | "title" | "summary"> & { status: DayStatus; video: boolean; task: boolean; locked: boolean; unlockIso: string | null })[];
  schedule: Schedule;
  links: HomeLink[];
  done: number;
  total: number;
  pct: number;
  videos: number;
  tasks: number;
};

/** Everything the sidebar and the home page need about the signed-in student. */
export async function getNavData(userId: string, isAdmin = false): Promise<NavData> {
  const sb = supabaseServer();
  const [{ data: lessonsRaw }, { data: progressRaw }, { data: linksRaw }, schedule] = await Promise.all([
    sb.from("lessons").select("id,day,title,summary").eq("published", true).order("day"),
    sb.from("progress").select("*").eq("user_id", userId),
    sb.from("home_links").select("*").order("sort"),
    getSchedule(sb),
  ]);
  const prog = new Map<number, Progress>(((progressRaw ?? []) as Progress[]).map((p) => [p.lesson_id, p]));
  const lessons = (lessonsRaw ?? []).map((l) => {
    const p = prog.get(l.id);
    const video = !!p?.video_done;
    const task = !!p?.task_done;
    const status: DayStatus = video && task ? "complete" : video || task ? "partial" : "todo";
    return { ...l, status, video, task, locked: !isUnlocked(schedule, l.day, isAdmin), unlockIso: unlockIso(schedule, l.day) };
  });
  const done = lessons.filter((l) => l.status === "complete").length;
  const total = lessons.length;
  return {
    schedule,
    lessons,
    links: (linksRaw ?? []) as HomeLink[],
    done,
    total,
    // Each lesson is worth two steps (video + task) so the bar moves on every click.
    pct: total ? Math.round((lessons.reduce((a, l) => a + (l.video ? 1 : 0) + (l.task ? 1 : 0), 0) / (total * 2)) * 100) : 0,
    videos: lessons.filter((l) => l.video).length,
    tasks: lessons.filter((l) => l.task).length,
  };
}
