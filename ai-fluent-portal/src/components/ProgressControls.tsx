"use client";

import { useState, useTransition } from "react";
import { toggleProgress } from "@/app/(app)/actions";
import { celebrate, celebrateBig } from "@/components/confetti";

type Props = { lessonId: number; videoDone: boolean; taskDone: boolean; part: "video" | "task" };

/** One toggle button. Fires confetti when something is completed. */
export default function ProgressControls({ lessonId, videoDone, taskDone, part }: Props) {
  const [state, setState] = useState({ video: videoDone, task: taskDone });
  const [pending, start] = useTransition();
  const on = part === "video" ? state.video : state.task;

  function click() {
    const value = !on;
    start(async () => {
      const res = await toggleProgress(lessonId, part === "video" ? "video_done" : "task_done", value);
      setState({ video: res.video_done, task: res.task_done });
      if (value) {
        if (res.complete) await celebrateBig();
        else await celebrate();
      }
    });
  }

  const label =
    part === "video" ? (on ? "✓ Video watched" : "Mark video as watched") : on ? "✓ Task done" : "Mark task as done";
  return (
    <button className={`btn ${on ? "btn-done" : ""}`} onClick={click} disabled={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}
