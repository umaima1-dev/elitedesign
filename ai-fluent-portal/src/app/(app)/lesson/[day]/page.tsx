import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSchedule, isUnlocked, unlockIso, fmtLong } from "@/lib/schedule";
import { LockIcon } from "@/components/icons";
import { supabaseServer } from "@/lib/supabase/server";
import { toEmbed } from "@/lib/embed";
import { sectionFor } from "@/lib/curriculum";
import ProgressControls from "@/components/ProgressControls";
import AskForm from "@/components/AskForm";
import ResourceItem from "@/components/ResourceItem";
import type { Lesson, Progress, Resource } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: { day: string } }) {
  const { user, profile } = await requireUser();
  const day = Number(params.day);
  if (!Number.isInteger(day)) notFound();

  const sb = supabaseServer();
  // Students can only read the public columns; video link and task text are fetched below once unlocked.
  const { data: lessonRaw } = await sb.from("lessons").select("id,day,title,summary,published").eq("day", day).eq("published", true).maybeSingle();
  if (!lessonRaw) notFound();
  const schedule = await getSchedule(sb);

  if (!isUnlocked(schedule, day, profile.role === "admin")) {
    const opens = unlockIso(schedule, day);
    return (
      <>
        <div className="crumbs">
          <Link href="/">← Dashboard</Link>
        </div>
        <div className="lockscreen">
          <div className="lock-ico">
            <LockIcon width={28} height={28} />
          </div>
          <p className="eyebrow">Day {String(day).padStart(2, "0")} · {sectionFor(day).name}</p>
          <h1>{lessonRaw.title}</h1>
          <p>
            {opens ? <>This day opens on <b>{fmtLong(opens)}</b>.</> : "This day is not open yet."} The video, task and files unlock together. One new day opens every day, and everything you unlock stays open.
          </p>
          <Link href="/" className="btn">
            Back to dashboard
          </Link>
        </div>
      </>
    );
  }

  const { data: extra } = await supabaseAdmin().from("lessons").select("video_url,task_title,task_body").eq("id", lessonRaw.id).single();
  const lesson = { ...lessonRaw, ...extra } as Lesson;

  const [{ data: res }, { data: pr }, { data: qs }, { data: all }] = await Promise.all([
    sb.from("resources").select("*").eq("lesson_id", lesson.id).order("sort").order("created_at"),
    sb.from("progress").select("*").eq("user_id", user.id).eq("lesson_id", lesson.id).maybeSingle(),
    sb.from("questions").select("id,message,created_at").eq("user_id", user.id).eq("lesson_id", lesson.id).order("created_at", { ascending: false }).limit(5),
    sb.from("lessons").select("day,title").eq("published", true).order("day"),
  ]);
  const resources = (res ?? []) as Resource[];
  const progress = pr as Progress | null;
  const prev = (all ?? []).filter((l) => l.day < day).pop();
  const nextL = (all ?? []).find((l) => l.day > day);
  const embed = toEmbed(lesson.video_url);
  const section = sectionFor(day);

  return (
    <>
      <div className="crumbs">
        <Link href="/">← Dashboard</Link>
      </div>
      <div className="lesson-head">
        <p className="eyebrow">
          Day {String(day).padStart(2, "0")} · {section.name}
        </p>
        <h1>{lesson.title}</h1>
        <p>{lesson.summary}</p>
      </div>

      <div className="lesson-grid">
        <div>
          <div className="video">
            {embed.type === "iframe" && (
              <iframe src={embed.src} title={lesson.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />
            )}
            {embed.type === "video" && <video src={embed.src} controls playsInline />}
            {embed.type === "none" && (
              <div className="video-empty">
                <b>Video coming soon</b>
                <span className="small" style={{ opacity: 0.7 }}>
                  This lesson&apos;s recording has not been added yet.
                </span>
              </div>
            )}
          </div>
          <div className="row" style={{ margin: "16px 0 22px" }}>
            <ProgressControls part="video" lessonId={lesson.id} videoDone={!!progress?.video_done} taskDone={!!progress?.task_done} />
          </div>

          <div className="panel">
            <h2>Today&apos;s task</h2>
            {lesson.task_title || lesson.task_body ? (
              <>
                {lesson.task_title && <h3>{lesson.task_title}</h3>}
                {lesson.task_body && <p className="task-body">{lesson.task_body}</p>}
                <ProgressControls part="task" lessonId={lesson.id} videoDone={!!progress?.video_done} taskDone={!!progress?.task_done} />
              </>
            ) : (
              <p className="muted">No task for this day.</p>
            )}
          </div>
        </div>

        <aside>
          <div className="panel">
            <h2>Resources</h2>
            {resources.length === 0 && <p className="muted">Files for this day will appear here.</p>}
            {resources.map((r) => (
              <ResourceItem key={r.id} r={r} />
            ))}
          </div>
          <AskForm lessonId={lesson.id} day={day} initial={(qs ?? []) as { id: string; message: string; created_at: string }[]} />
        </aside>
      </div>

      <div className="pager">
        {prev ? (
          <Link className="btn btn-ghost" href={`/lesson/${prev.day}`}>
            ← Day {prev.day}
          </Link>
        ) : (
          <span />
        )}
        {nextL && (
          <Link className="btn" href={`/lesson/${nextL.day}`}>
            Day {nextL.day} →
          </Link>
        )}
      </div>
    </>
  );
}
