const num = (v: string | undefined, d: number) => {
  if (v === undefined || v === "") return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

export type Env = Record<string, string | undefined>;

export function getConfig(env: Env = process.env) {
  return {
    hashSalt: env.HASH_SALT || "",
    cronSecret: env.CRON_SECRET || "",
    supabaseUrl: env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "",
    serviceKey: env.SUPABASE_SERVICE_ROLE_KEY || "",
    tavilyKey: env.TAVILY_API_KEY || "",
    exaKey: env.EXA_API_KEY || "",
    apifyKey: env.APIFY_API_TOKEN || "",
    geminiKey: env.GEMINI_API_KEY || "",
    groqKey: env.GROQ_API_KEY || "",
    geminiModel: env.GEMINI_MODEL || "gemini-2.0-flash",
    groqModel: env.GROQ_MODEL || "llama-3.3-70b-versatile",
    searchOrder: (env.SEARCH_ORDER || "tavily,exa,apify")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    caps: {
      tavily: num(env.TAVILY_MONTHLY_CAP, 900),
      exa: num(env.EXA_MONTHLY_CAP, 2000),
      apify: num(env.APIFY_MONTHLY_CAP, 20),
    } as Record<string, number>,
    maxQueriesPerRun: num(env.MAX_QUERIES_PER_RUN, 3),
    resultsPerQuery: num(env.RESULTS_PER_QUERY, 10),
    batchSize: num(env.PROCESS_BATCH, 15),
    aiMaxPerRun: num(env.AI_MAX_PER_RUN, 40),
    timeBudgetMs: num(env.TIME_BUDGET_MS, 45000),
    dedupeDays: num(env.DEDUPE_DAYS, 30),
    signalDelayMs: num(env.SIGNAL_DELAY_MS, 2000),
    signalMaxRequests: num(env.SIGNAL_MAX_REQUESTS, 30),
    botContact: env.BOT_CONTACT_URL || "",
    scraperDelayMs: num(env.SCRAPER_DELAY_MS, 2000),
    scraperTimeoutMs: num(env.SCRAPER_TIMEOUT_MS, 12000),
    scraperRetries: num(env.SCRAPER_RETRIES, 2),
    scraperMaxRequests: num(env.SCRAPER_MAX_REQUESTS, 120),
    scraperMaxListings: num(env.SCRAPER_MAX_LISTINGS, 20),
    // robots.txt checking is off by default (owner's decision); set SCRAPER_RESPECT_ROBOTS=true to turn it on
    scraperRespectRobots: /^(1|true|yes)$/i.test(env.SCRAPER_RESPECT_ROBOTS || ""),
    scraperContactUrl: env.SCRAPER_CONTACT_URL || "",
    freshDays: num(env.COLLECT_DAYS, 30),
  };
}
export type Config = ReturnType<typeof getConfig>;
