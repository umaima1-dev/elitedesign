import { getConfig } from "../src/lib/config";
import { makeClassifier } from "../src/lib/pipeline/llm";
import { MemoryStore } from "../src/lib/store/memory";

export const cfg = getConfig({ HASH_SALT: "test-salt", MAX_QUERIES_PER_RUN: "3" });

export function seeded() {
  const store = new MemoryStore();
  store.targets = [
    { id: "t1", name: "UAE buyers", region: "UAE", queries: ["looking to buy villa in Dubai"], active: true, last_collected_at: null },
    { id: "t2", name: "UK buyers", region: "UK", queries: ["looking to buy flat in London"], active: true, last_collected_at: null },
  ];
  store.sources = [
    { id: "s1", name: "PropForum", domain: "propforum.example", kind: "forum", approved: true, approved_by: "admin", approved_at: "2026-12-01", approval_note: "ToS reviewed", terms_url: null, export_reference: true, active: true, scrape_allowed: false },
    { id: "s2", name: "Unapproved", domain: "blocked.example", kind: "website", approved: false, approved_by: null, approved_at: null, approval_note: null, terms_url: null, export_reference: false, active: true, scrape_allowed: false },
  ];
  return store;
}
export const classifier = () => makeClassifier(cfg, (() => { throw new Error("no network in tests"); }) as unknown as typeof fetch);
