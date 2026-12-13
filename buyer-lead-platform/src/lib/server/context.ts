import { timingSafeEqual } from "node:crypto";
import { getConfig } from "../config";
import { makeClassifier } from "../pipeline/llm";
import { buildProviders, makeChain } from "../search/chain";
import { SupabaseStore } from "../store/supabase";

let store: SupabaseStore | null = null;
export function getStore(): SupabaseStore {
  if (!store) store = new SupabaseStore(getConfig());
  return store;
}

export function deps() {
  const cfg = getConfig();
  const s = getStore();
  return { cfg, store: s, chain: makeChain(cfg, s, buildProviders(cfg)), classifier: makeClassifier(cfg) };
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface Staff { id: string; email: string; role: "admin" | "reviewer" }

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireStaff(req: Request, admin = false): Promise<Staff> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Sign in required");
  const db = getStore().client;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Invalid session");
  const r = await db.from("staff").select("role,email").eq("user_id", data.user.id).maybeSingle();
  if (!r.data) throw new HttpError(403, "Not authorised");
  const role = r.data.role as "admin" | "reviewer";
  if (admin && role !== "admin") throw new HttpError(403, "Admin only");
  return { id: data.user.id, email: data.user.email || r.data.email || "unknown", role };
}

export function requireCron(req: Request) {
  const cfg = getConfig();
  const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!cfg.cronSecret || cfg.cronSecret.length < 16 || !safeEqual(given, cfg.cronSecret)) throw new HttpError(401, "Unauthorised");
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("api error", (e as Error).message);
    return json({ error: "Something went wrong" }, 500);
  }
}

export function maskPhone(p: string | null) { return p ? `${p.slice(0, 4)}•••${p.slice(-3)}` : null; }
export function maskEmail(e: string | null) {
  if (!e) return null;
  const [u, d] = e.split("@");
  return `${u.slice(0, 1)}•••@${d}`;
}

/** Lead as shown in the dashboard: contact masked, internal fields removed. */
export function publicLead(l: import("../types").Lead) {
  const { phone_hash: _p, email_hash: _e, text_norm: _t, raw_post_id: _r, ...rest } = l;
  return { ...rest, phone_e164: maskPhone(l.phone_e164), email: maskEmail(l.email) };
}
