import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { reindexKnowledgeBase } from "@/lib/kb";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST() {
  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const { chunks } = await reindexKnowledgeBase();
    return NextResponse.json({ ok: true, chunks });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
