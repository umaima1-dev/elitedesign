"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TRACKS } from "@/lib/curriculum";
import { getSchedule, isUnlocked } from "@/lib/schedule";

export async function toggleProgress(lessonId: number, field: "video_done" | "task_done", value: boolean) {
  const { user, profile } = await requireUser();
  const sb = supabaseServer();

  const { data: lesson } = await sb.from("lessons").select("day").eq("id", lessonId).single();
  if (!lesson || !isUnlocked(await getSchedule(sb), lesson.day, profile.role === "admin")) throw new Error("This day is not unlocked yet.");

  const { data: existing } = await sb.from("progress").select("*").eq("user_id", user.id).eq("lesson_id", lessonId).maybeSingle();
  const next = {
    user_id: user.id,
    lesson_id: lessonId,
    video_done: existing?.video_done ?? false,
    task_done: existing?.task_done ?? false,
    [field]: value,
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb.from("progress").upsert(next, { onConflict: "user_id,lesson_id" });
  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/lesson/[day]", "page");
  return { video_done: next.video_done, task_done: next.task_done, complete: next.video_done && next.task_done };
}

export async function setTrack(formData: FormData) {
  const { user } = await requireUser();
  const track = String(formData.get("track") ?? "");
  if (!TRACKS.some((t) => t.id === track)) return;
  // Students have no UPDATE policy on profiles; the server writes it after verifying the session.
  await supabaseAdmin().from("profiles").update({ track }).eq("id", user.id);
  revalidatePath("/");
}
