import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSchedule, isUnlocked } from "@/lib/schedule";

export const runtime = "nodejs";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One-way: student question -> private Slack channel via Incoming Webhook. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const lessonId = Number(body?.lessonId);
  const message = String(body?.message ?? "").trim().slice(0, 3000);
  if (!lessonId || message.length < 3) return NextResponse.json({ error: "Please write your question." }, { status: 400 });

  const sb = supabaseServer();
  const { data: lesson } = await sb.from("lessons").select("id,day,title").eq("id", lessonId).single();
  if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  if (!isUnlocked(await getSchedule(sb), lesson.day, session.profile.role === "admin")) {
    return NextResponse.json({ error: "This day is not unlocked yet." }, { status: 403 });
  }

  // Simple abuse guard: max 3 questions per minute per student.
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await sb.from("questions").select("id", { count: "exact", head: true }).eq("user_id", session.user.id).gte("created_at", since);
  if ((count ?? 0) >= 3) return NextResponse.json({ error: "Easy there. Please wait a minute before sending another." }, { status: 429 });

  const { data: q, error } = await sb
    .from("questions")
    .insert({ user_id: session.user.id, lesson_id: lessonId, message })
    .select("id")
    .single();
  if (error || !q) return NextResponse.json({ error: "Could not save your question." }, { status: 500 });

  const { profile } = session;
  const label = `${profile.username} · Day ${lesson.day}`;
  let status = "not_configured";

  if (process.env.SLACK_WEBHOOK_URL) {
    try {
      const quoted = esc(message).split("\n").map((l) => `> ${l}`).join("\n");
      const res = await fetch(process.env.SLACK_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `New question from ${label}`,
          blocks: [
            { type: "header", text: { type: "plain_text", text: label.slice(0, 150) } },
            { type: "section", text: { type: "mrkdwn", text: `*Day ${lesson.day}: ${esc(lesson.title)}*\n${quoted}` } },
            {
              type: "context",
              elements: [
                {
                  type: "mrkdwn",
                  text: `Student: ${esc(profile.full_name || profile.username)} | Reply to: ${esc(profile.contact_email || "no email on file")}`,
                },
              ],
            },
          ],
        }),
      });
      status = res.ok ? "sent" : `failed_${res.status}`;
    } catch {
      status = "failed";
    }
  }

  // Students have no UPDATE policy on questions, so the delivery status is written with the service role.
  await supabaseAdmin().from("questions").update({ slack_status: status }).eq("id", q.id);
  // Questions are saved even if Slack is down, so nothing is lost.
  return NextResponse.json({ ok: true, delivered: status === "sent" });
}
