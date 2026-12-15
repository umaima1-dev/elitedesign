import { parseRobots, robotsAllows, type Fetcher } from "../../connectors/polite";
import { sameSite } from "./url";

export interface FetchOpts {
  delayMs: number;
  timeoutMs: number;
  retries: number;
  maxRequests: number;
  /** Check robots.txt before each page. Default false; opt in with SCRAPER_RESPECT_ROBOTS. */
  respectRobots?: boolean;
  contactUrl?: string;
  maxBytes?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface Page {
  ok: boolean;
  status: number;
  text: string;
  url: string;
  reason?: string;
}

const UA_NAME = "BuyerLeadScraper/1.0";

/**
 * One fetcher per site run. Checks robots.txt only when `respectRobots` is on, waits `delayMs` between requests, retries 429/503 with backoff,
 * and stops the whole site for good on 401/403. No proxies, no spoofing, no captcha handling.
 */
export class ScrapeFetcher {
  requests = 0;
  stopped: string | null = null;
  private last = 0;
  private robots = new Map<string, ReturnType<typeof parseRobots> | null>();
  readonly sitemaps = new Map<string, string[]>();

  constructor(private f: Fetcher, private o: FetchOpts) {}

  private ua() {
    return this.o.contactUrl ? `${UA_NAME} (+${this.o.contactUrl})` : UA_NAME;
  }
  private sleep(ms: number) {
    return (this.o.sleep ?? ((n) => new Promise<void>((r) => setTimeout(r, n))))(ms);
  }
  private async pause() {
    const wait = this.last + this.o.delayMs - Date.now();
    if (wait > 0) await this.sleep(wait);
    this.last = Date.now();
  }

  private async once(url: string): Promise<Response> {
    this.requests++;
    await this.pause();
    return this.f(url, {
      headers: { "user-agent": this.ua(), accept: "text/html,application/xhtml+xml,application/xml;q=0.9", "accept-language": "en" },
      redirect: "manual",
      signal: AbortSignal.timeout(this.o.timeoutMs),
    });
  }

  /** GET with same-site redirects (max 3), retry on 429/503, hard stop on 401/403. */
  private async request(url: string): Promise<Page> {
    let cur = url;
    for (let hop = 0; hop <= 3; hop++) {
      let res: Response | null = null;
      for (let attempt = 0; attempt <= this.o.retries; attempt++) {
        if (this.requests >= this.o.maxRequests) return { ok: false, status: 0, text: "", url: cur, reason: "request cap reached" };
        try {
          res = await this.once(cur);
        } catch (e) {
          if (attempt === this.o.retries) return { ok: false, status: 0, text: "", url: cur, reason: `network: ${(e as Error).message}`.slice(0, 120) };
          await this.sleep(this.o.delayMs * 2 ** attempt);
          continue;
        }
        if (res.status === 429 || res.status === 503) {
          if (attempt === this.o.retries) break;
          const ra = Number(res.headers.get("retry-after"));
          await this.sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : this.o.delayMs * 2 ** (attempt + 1));
          continue;
        }
        break;
      }
      if (!res) return { ok: false, status: 0, text: "", url: cur, reason: "no response" };
      if (res.status === 401 || res.status === 403) {
        this.stopped = `blocked (${res.status}): stopped for this site`;
        return { ok: false, status: res.status, text: "", url: cur, reason: this.stopped };
      }
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get("location");
        if (!loc) return { ok: false, status: res.status, text: "", url: cur, reason: "redirect without location" };
        const next = new URL(loc, cur).toString();
        if (!sameSite(next, url)) return { ok: false, status: res.status, text: "", url: cur, reason: "redirect to another site" };
        cur = next;
        continue;
      }
      if (res.status !== 200) return { ok: false, status: res.status, text: "", url: cur, reason: `status ${res.status}` };
      const text = (await res.text()).slice(0, this.o.maxBytes ?? 2_000_000);
      return { ok: true, status: 200, text, url: cur };
    }
    return { ok: false, status: 0, text: "", url: cur, reason: "too many redirects" };
  }

  private async rulesFor(origin: string) {
    if (this.robots.has(origin)) return this.robots.get(origin)!;
    let rules: ReturnType<typeof parseRobots> | null = null;
    const r = await this.request(`${origin}/robots.txt`);
    if (r.ok) {
      rules = parseRobots(r.text);
      this.sitemaps.set(origin, [...r.text.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]));
    } else if (r.status === 404 || r.status === 410) rules = [];
    this.robots.set(origin, rules);
    return rules;
  }

  async get(url: string): Promise<Page> {
    if (this.stopped) return { ok: false, status: 0, text: "", url, reason: this.stopped };
    let u: URL;
    try { u = new URL(url); } catch { return { ok: false, status: 0, text: "", url, reason: "bad url" }; }
    if (u.protocol !== "https:") return { ok: false, status: 0, text: "", url, reason: "https only" };
    if (this.o.respectRobots) {
      const rules = await this.rulesFor(u.origin);
      if (this.stopped) return { ok: false, status: 0, text: "", url, reason: this.stopped };
      if (!rules) return { ok: false, status: 0, text: "", url, reason: "robots.txt unreadable: skipped" };
      if (!robotsAllows(rules, u.pathname + u.search)) return { ok: false, status: 0, text: "", url, reason: "disallowed by robots.txt" };
    }
    return this.request(url);
  }
}
