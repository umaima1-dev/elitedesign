"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ResourceItem from "@/components/ResourceItem";
import type { Resource } from "@/lib/types";

export type LibRow = Resource & { day: number; lesson_title: string };

const GROUPS = [
  { id: "all", label: "All" },
  { id: "file", label: "Files and zips", kinds: ["file", "zip"] },
  { id: "skill", label: "Skills", kinds: ["skill"] },
  { id: "prompt", label: "Prompts and text", kinds: ["prompt", "text", "markdown", "html"] },
  { id: "link", label: "Links", kinds: ["link"] },
] as const;

export default function ResourceLibrary({ rows }: { rows: LibRow[] }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string>("all");
  const [day, setDay] = useState<number | "all">("all");

  const days = useMemo(() => Array.from(new Set(rows.map((r) => r.day))).sort((a, b) => a - b), [rows]);
  const filtered = useMemo(() => {
    const g = GROUPS.find((x) => x.id === group);
    const kinds = g && "kinds" in g ? (g.kinds as readonly string[]) : null;
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (day === "all" || r.day === day) &&
        (!kinds || kinds.includes(r.kind)) &&
        (!needle || `${r.title} ${r.description ?? ""} ${r.lesson_title}`.toLowerCase().includes(needle)),
    );
  }, [rows, q, group, day]);

  const byDay = useMemo(() => {
    const m = new Map<number, LibRow[]>();
    filtered.forEach((r) => m.set(r.day, [...(m.get(r.day) ?? []), r]));
    return Array.from(m.entries()).sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  return (
    <>
      <div className="lib-tools">
        <input className="lib-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files, prompts and Skills…" />
        <select value={day} onChange={(e) => setDay(e.target.value === "all" ? "all" : Number(e.target.value))} aria-label="Filter by day">
          <option value="all">All days</option>
          {days.map((d) => (
            <option key={d} value={d}>
              Day {d}
            </option>
          ))}
        </select>
      </div>
      <div className="chips">
        {GROUPS.map((g) => (
          <button key={g.id} className={`track ${group === g.id ? "on" : ""}`} onClick={() => setGroup(g.id)}>
            {g.label}
          </button>
        ))}
      </div>

      {byDay.length === 0 && <p className="muted">Nothing matches. Files appear here as each day&apos;s resources are added.</p>}
      {byDay.map(([d, items]) => (
        <section key={d} className="lib-day">
          <div className="lib-day-head">
            <span className="dayno serif">{String(d).padStart(2, "0")}</span>
            <div>
              <h3>{items[0].lesson_title}</h3>
              <Link href={`/lesson/${d}`} className="textlink">
                Open Day {d}
              </Link>
            </div>
            <span className="pill">{items.length} {items.length === 1 ? "file" : "files"}</span>
          </div>
          {items.map((r) => (
            <ResourceItem key={r.id} r={r} />
          ))}
        </section>
      ))}
    </>
  );
}
