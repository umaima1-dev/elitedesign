"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let sb: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!sb) sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "");
  return sb;
}

export async function token(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const t = await token();
  if (!t) {
    window.location.href = "/login";
    throw new Error("Not signed in");
  }
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${t}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  const r = await fetch(path, { ...init, headers });
  if (r.status === 401) {
    window.location.href = "/login";
    throw new Error("Session expired");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || `Request failed (${r.status})`);
  return data as T;
}

export async function download(path: string, fallbackName: string) {
  const t = await token();
  const r = await fetch(path, { headers: { authorization: `Bearer ${t}` } });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || "Download failed");
  const blob = await r.blob();
  const name = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") || "")?.[1] || fallbackName;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
