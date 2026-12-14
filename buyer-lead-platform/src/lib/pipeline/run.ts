import type { Config } from "../config";
import type { SearchChain } from "../search/chain";
import type { Store } from "../store/types";
import type { Region } from "../types";
import { collectSignals, type SignalResult } from "../connectors/signals";
import { collect, type CollectResult } from "./collect";
import { ingest } from "./ingest";
import type { Classifier } from "./llm";

export interface RunStats {
  collect?: CollectResult;
  signals?: SignalResult;
  processed: number;
  inserted: number;
  qualified: number;
  review: number;
  rejected: number;
  dropped: Record<string, number>;
  remaining: number;
}

export async function runPipeline(opts: {
  stage: "collect" | "process" | "signals" | "all";
  store: Store;
  cfg: Config;
  chain: SearchChain;
  classifier: Classifier;
  now?: () => Date;
}): Promise<RunStats> {
  const { store, cfg, stage } = opts;
  const clock = opts.now ?? (() => new Date());
  const started = Date.now();
  const stats: RunStats = { processed: 0, inserted: 0, qualified: 0, review: 0, rejected: 0, dropped: {}, remaining: 0 };

  if (stage === "collect" || stage === "all") stats.collect = await collect(store, cfg, opts.chain, clock());

  if (stage === "signals" || stage === "all") stats.signals = await collectSignals(store, cfg);

  if (stage === "process" || stage === "all") {
    const regions = [...new Set((await store.listTargets()).filter((t) => t.active).map((t) => t.region))] as Region[];
    const ctx = { store, cfg, classifier: opts.classifier, regions, now: clock() };
    const posts = await store.takeNewRawPosts(cfg.batchSize);
    for (const post of posts) {
      if (Date.now() - started > cfg.timeBudgetMs) break;
      stats.processed++;
      const platform = post.source_domain;
      try {
        const out = await ingest(
          {
            origin: "web",
            platform,
            url: post.url,
            postedAt: post.published_at,
            name: null,
            text: post.content,
            consent: {
              basis: "public_post",
              wording_version: null,
              note: `Contact details were posted publicly by the buyer on ${platform}`,
              at: clock().toISOString(),
            },
            rawPostId: post.id,
          },
          ctx,
        );
        if (out.kind === "inserted") {
          stats.inserted++;
          stats[out.status]++;
          await store.markRawPost(post.id, "done", out.reason);
        } else {
          stats.dropped[out.reason] = (stats.dropped[out.reason] ?? 0) + 1;
          await store.markRawPost(post.id, "dropped", out.reason);
        }
      } catch (e) {
        await store.markRawPost(post.id, "dropped", `error: ${(e as Error).message}`.slice(0, 200));
        stats.dropped.error = (stats.dropped.error ?? 0) + 1;
      }
    }
    stats.remaining = await store.countNewRawPosts();
  }
  return stats;
}
