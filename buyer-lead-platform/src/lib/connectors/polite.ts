/**
 * Polite fetching for public pages. Rules (also NFR-SEC-002 of the supplier-discovery PRD):
 *  - identify honestly, never disguise the client
 *  - obey robots.txt, fail closed if it cannot be read
 *  - one request at a time per host with a delay, hard page cap per run
 *  - stop at 401/403/429: never retry around a block or a login wall
 */
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export const BOT_NAME = "BuyerLeadBot";

interface Rule { allow: boolean; pattern: string }

export function parseRobots(txt: string, agent = BOT_NAME): Rule[] {
  const groups: Array<{ agents: string[]; rules: Rule[] }> = [];
  let cur: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].trim();
    if (k === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
    } else if ((k === "allow" || k === "disallow") && cur) {
      lastWasAgent = false;
      if (v) cur.rules.push({ allow: k === "allow", pattern: v });
    } else lastWasAgent = false;
  }
  const a = agent.toLowerCase();
  const specific = groups.filter((g) => g.agents.some((x) => x !== "*" && a.includes(x)));
  const pick = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  return pick.flatMap((g) => g.rules);
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp("^" + body.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""));
  return re.test(path);
}

/** Longest matching rule wins; Allow wins ties; no match means allowed. */
export function robotsAllows(rules: Rule[], path: string): boolean {
  let best: Rule | null = null;
  for (const r of rules) {
    if (!matches(r.pattern, path)) continue;
    if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

export class PoliteClient {
  private robots = new Map<string, Rule[] | null>();
  private last = 0;
  requests = 0;
  stopped: string | null = null;

  constructor(
    private f: Fetcher,
    private opts: { delayMs: number; maxRequests: number; maxBytes?: number; timeoutMs?: number; contact?: string; sleep?: (ms: number) => Promise<void> },
  ) {}

  private headers() {
    const contact = this.opts.contact ? ` (+${this.opts.contact})` : "";
    return { "user-agent": `${BOT_NAME}/1.0${contact}`, accept: "text/html,application/xhtml+xml" };
  }

  private async pause() {
    const wait = this.last + this.opts.delayMs - Date.now();
    if (wait > 0) await (this.opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(wait);
    this.last = Date.now();
  }

  private async raw(url: string): Promise<Response> {
    this.requests++;
    await this.pause();
    return this.f(url, { headers: this.headers(), redirect: "manual", signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10000) });
  }

  private async rulesFor(origin: string): Promise<Rule[] | null> {
    if (this.robots.has(origin)) return this.robots.get(origin)!;
    let rules: Rule[] | null = null;
    try {
      const r = await this.raw(`${origin}/robots.txt`);
      if (r.status === 200) rules = parseRobots(await r.text());
      else if (r.status === 404 || r.status === 410) rules = []; // no robots.txt: nothing is disallowed
    } catch {
      rules = null;
    }
    this.robots.set(origin, rules);
    return rules;
  }

  /** Returns HTML text, or null with `reason` when the page must not or cannot be fetched. */
  async get(url: string): Promise<{ html: string | null; reason?: string }> {
    if (this.stopped) return { html: null, reason: this.stopped };
    if (this.requests >= this.opts.maxRequests) return { html: null, reason: "request cap reached" };
    let u: URL;
    try { u = new URL(url); } catch { return { html: null, reason: "bad url" }; }
    if (u.protocol !== "https:") return { html: null, reason: "https only" };
    const rules = await this.rulesFor(u.origin);
    if (!rules) return { html: null, reason: "robots.txt unreadable: skipped" };
    if (!robotsAllows(rules, u.pathname + u.search)) return { html: null, reason: "disallowed by robots.txt" };
    if (this.requests >= this.opts.maxRequests) return { html: null, reason: "request cap reached" };
    const r = await this.raw(url);
    if ([401, 403, 429].includes(r.status)) {
      this.stopped = `blocked (${r.status}): stopped, not retrying`;
      return { html: null, reason: this.stopped };
    }
    if (r.status !== 200) return { html: null, reason: `status ${r.status}` };
    if (!/html|text/i.test(r.headers.get("content-type") || "text/html")) return { html: null, reason: "not html" };
    const html = (await r.text()).slice(0, this.opts.maxBytes ?? 1_500_000);
    return { html };
  }
}
