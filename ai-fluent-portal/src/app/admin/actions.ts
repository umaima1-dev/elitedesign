"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cleanUsername, generatePassword, studentEmail } from "@/lib/util";
import type { ResourceKind } from "@/lib/types";

// ---------- students ----------
export type CreatedRow = { full_name: string; username: string; password: string; error?: string };
export type CreateState = { rows?: CreatedRow[]; error?: string };

function parseBulk(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [name = "", username = "", email = ""] = line.split(",").map((s) => s.trim());
      return { full_name: name, username, contact_email: email };
    })
    // Skip a header row like "name,username,email".
    .filter((r) => !/^(full[_ ]?name|name)$/i.test(r.full_name));
}

export async function createStudents(_prev: CreateState, formData: FormData): Promise<CreateState> {
  await requireAdmin();
  const people = parseBulk(String(formData.get("bulk") ?? ""));
  const single = {
    full_name: String(formData.get("full_name") ?? "").trim(),
    username: String(formData.get("username") ?? "").trim(),
    contact_email: String(formData.get("contact_email") ?? "").trim(),
  };
  if (single.full_name || single.username) people.unshift(single);
  if (!people.length) return { error: "Add a student, or paste a list (name, username, email per line)." };
  if (people.length > 200) return { error: "Please add at most 200 students at a time." };

  const sb = supabaseAdmin();
  const rows: CreatedRow[] = [];
  for (const p of people) {
    const fallback = p.full_name.toLowerCase().split(/\s+/).filter(Boolean).join(".");
    const username = cleanUsername(p.username || fallback);
    const password = generatePassword();
    if (!username) {
      rows.push({ full_name: p.full_name, username: "", password: "", error: "Missing name or username" });
      continue;
    }
    const { data, error } = await sb.auth.admin.createUser({
      email: studentEmail(username),
      password,
      email_confirm: true,
      user_metadata: { username, full_name: p.full_name },
    });
    if (error || !data.user) {
      rows.push({ full_name: p.full_name, username, password: "", error: /already/i.test(error?.message ?? "") ? "Username already taken" : error?.message });
      continue;
    }
    const { error: pErr } = await sb.from("profiles").insert({
      id: data.user.id,
      username,
      full_name: p.full_name || null,
      contact_email: p.contact_email || null,
      role: "student",
    });
    if (pErr) {
      await sb.auth.admin.deleteUser(data.user.id); // keep auth and profiles in sync
      rows.push({ full_name: p.full_name, username, password: "", error: pErr.message });
      continue;
    }
    rows.push({ full_name: p.full_name, username, password });
  }
  revalidatePath("/admin");
  revalidatePath("/admin/students");
  return { rows };
}

export async function resetPassword(userId: string): Promise<string> {
  await requireAdmin();
  const password = generatePassword();
  const { error } = await supabaseAdmin().auth.admin.updateUserById(userId, { password });
  if (error) throw new Error(error.message);
  return password;
}

export async function setActive(userId: string, active: boolean) {
  await requireAdmin();
  const sb = supabaseAdmin();
  await sb.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" });
  await sb.from("profiles").update({ is_active: active }).eq("id", userId);
  revalidatePath("/admin/students");
}

// ---------- lessons ----------
export async function saveLesson(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const day = Number(formData.get("day"));
  await supabaseAdmin()
    .from("lessons")
    .update({
      title: String(formData.get("title") ?? "").trim() || `Day ${day}`,
      summary: String(formData.get("summary") ?? "").trim() || null,
      video_url: String(formData.get("video_url") ?? "").trim() || null,
      task_title: String(formData.get("task_title") ?? "").trim() || null,
      task_body: String(formData.get("task_body") ?? "").trim() || null,
      published: formData.get("published") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  revalidatePath(`/admin/lessons/${day}`);
  revalidatePath("/admin/lessons");
  revalidatePath("/");
  revalidatePath(`/lesson/${day}`);
}

const KINDS: ResourceKind[] = ["link", "file", "text", "prompt", "markdown", "html", "skill", "zip"];

export async function addResource(formData: FormData) {
  await requireAdmin();
  const sb = supabaseAdmin();
  const lessonId = Number(formData.get("lesson_id"));
  const day = Number(formData.get("day"));
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  let kind = String(formData.get("kind") ?? "link") as ResourceKind;
  if (!KINDS.includes(kind)) kind = "link";

  const content = String(formData.get("content") ?? "");
  const url = String(formData.get("url") ?? "").trim();
  const file = formData.get("file");

  const row: Record<string, unknown> = {
    lesson_id: lessonId,
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    kind,
  };

  if (file instanceof File && file.size > 0) {
    const safe = file.name.replace(/[^\w.-]+/g, "-");
    const path = `${lessonId}/${crypto.randomUUID()}-${safe}`;
    const { error } = await sb.storage.from("resources").upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type || "application/octet-stream",
    });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    row.storage_path = path;
    row.file_name = file.name;
    if (kind === "link" || kind === "text" || kind === "prompt") row.kind = /\.zip$/i.test(file.name) ? "zip" : "file";
  } else if (content.trim()) {
    row.content = content;
    if (kind === "link") row.kind = "text";
  } else if (url) {
    row.url = url;
    row.kind = "link";
  } else {
    return; // nothing to attach
  }

  const { count } = await sb.from("resources").select("id", { count: "exact", head: true }).eq("lesson_id", lessonId);
  row.sort = count ?? 0;
  const { error } = await sb.from("resources").insert(row);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/lessons/${day}`);
  revalidatePath(`/lesson/${day}`);
}

export async function deleteResource(formData: FormData) {
  await requireAdmin();
  const sb = supabaseAdmin();
  const id = String(formData.get("id"));
  const day = Number(formData.get("day"));
  const { data: r } = await sb.from("resources").select("storage_path").eq("id", id).single();
  if (r?.storage_path) await sb.storage.from("resources").remove([r.storage_path]);
  await sb.from("resources").delete().eq("id", id);
  revalidatePath(`/admin/lessons/${day}`);
  revalidatePath(`/lesson/${day}`);
}

// ---------- home tiles ----------
export async function saveLink(formData: FormData) {
  await requireAdmin();
  await supabaseAdmin()
    .from("home_links")
    .update({
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim() || null,
      url: String(formData.get("url") ?? "").trim() || null,
    })
    .eq("id", Number(formData.get("id")));
  revalidatePath("/admin/links");
  revalidatePath("/");
}

// ---------- calendar ----------
export async function saveStartDate(formData: FormData) {
  await requireAdmin();
  const v = String(formData.get("start_date") ?? "").trim();
  const sb = supabaseAdmin();
  const tz = String(formData.get("timezone") ?? "").trim();
  if (tz) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      await sb.from("settings").upsert({ key: "timezone", value: tz });
    } catch {
      /* ignore an invalid timezone name and keep the previous one */
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) await sb.from("settings").upsert({ key: "start_date", value: v });
  else await sb.from("settings").delete().eq("key", "start_date");
  revalidatePath("/admin/calendar");
  revalidatePath("/calendar");
  revalidatePath("/", "layout");
}

export async function addEvent(formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("event_date") ?? "").trim();
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  await supabaseAdmin().from("events").insert({
    title,
    event_date: date,
    event_time: String(formData.get("event_time") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    url: String(formData.get("url") ?? "").trim() || null,
  });
  revalidatePath("/admin/calendar");
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function deleteEvent(formData: FormData) {
  await requireAdmin();
  await supabaseAdmin().from("events").delete().eq("id", String(formData.get("id")));
  revalidatePath("/admin/calendar");
  revalidatePath("/calendar");
  revalidatePath("/");
}
