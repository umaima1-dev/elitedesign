import { z } from "zod";
import type { Config } from "../config";
import type { Classification } from "../types";
import { maskPII } from "./mask";
import { classifyByRules } from "./rules";

const Out = z.object({
  is_buyer: z.coerce.boolean().default(false),
  seller_or_agent: z.coerce.boolean().default(false),
  spam: z.coerce.boolean().default(false),
  intent: z.coerce.number().default(0),
  genuine: z.coerce.number().default(0),
  property_type: z.string().nullish(),
  market_country: z.string().nullish(),
  market_city: z.string().nullish(),
  budget_min: z.coerce.number().nullish(),
  budget_max: z.coerce.number().nullish(),
  currency: z.string().nullish(),
  timeline: z.string().nullish(),
  summary: z.string().default(""),
  language: z.string().nullish(),
});

const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

export function buildPrompt(maskedText: string): string {
  return [
    "You classify public posts for a property buyer-lead system. Reply with ONLY a JSON object.",
    "Keys: is_buyer (true only if an individual or investor wants to BUY residential or commercial property),",
    "seller_or_agent (true if the author is selling, renting out or is an agent/broker/company),",
    "spam (bool), intent (0-1, how clearly they want to buy), genuine (0-1, real individual, not agent/seller/spam),",
    "property_type (apartment|villa|townhouse|penthouse|land|office|commercial|other|null),",
    "market_country (ISO-3166 alpha-2 of the country they want to BUY in, or null),",
    "market_city (string or null), budget_min and budget_max (numbers or null), currency (ISO-4217 or null),",
    "timeline (short phrase or null), summary (max 200 chars, plain English, no names, phones or emails),",
    "language (en|ar|ur|other).",
    "Never invent facts. Use null when unknown. Placeholders like [PHONE] and [EMAIL] are removed contact details.",
    "<post>",
    maskedText.slice(0, 3000),
    "</post>",
  ].join("\n");
}

export function parseModelJson(raw: string): Omit<Classification, "engine"> | null {
  const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
  const r = Out.safeParse(obj);
  if (!r.success) return null;
  const v = r.data;
  return {
    is_buyer: v.is_buyer,
    seller_or_agent: v.seller_or_agent,
    spam: v.spam,
    intent: clamp(v.intent),
    genuine: clamp(v.genuine),
    property_type: v.property_type || null,
    market_country: v.market_country ? v.market_country.toUpperCase().slice(0, 2) : null,
    market_city: v.market_city || null,
    budget_min: v.budget_min ?? null,
    budget_max: v.budget_max ?? null,
    currency: v.currency ? v.currency.toUpperCase().slice(0, 3) : null,
    timeline: v.timeline || null,
    summary: maskPII(v.summary || "").slice(0, 200),
    language: v.language || null,
  };
}

type Fetch = typeof fetch;

async function callGemini(cfg: Config, prompt: string, f: Fetch): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.geminiModel)}:generateContent`;
  const r = await f(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": cfg.geminiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return j.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function callGroq(cfg: Config, prompt: string, f: Fetch): Promise<string> {
  const r = await f("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.groqKey}` },
    body: JSON.stringify({
      model: cfg.groqModel,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`groq ${r.status}`);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? "";
}

export interface Classifier {
  classify(rawText: string): Promise<Classification>;
  aiCalls: number;
}

/** Gemini first, then Groq, then offline rules. Only masked text ever leaves the server. */
export function makeClassifier(cfg: Config, f: Fetch = fetch): Classifier {
  const state = { aiCalls: 0, geminiDown: false, groqDown: false };
  return {
    get aiCalls() {
      return state.aiCalls;
    },
    async classify(rawText: string): Promise<Classification> {
      const rules = classifyByRules(rawText);
      if (state.aiCalls >= cfg.aiMaxPerRun) return rules;
      const prompt = buildPrompt(maskPII(rawText));
      const engines: Array<["gemini" | "groq", () => Promise<string>]> = [];
      if (cfg.geminiKey && !state.geminiDown) engines.push(["gemini", () => callGemini(cfg, prompt, f)]);
      if (cfg.groqKey && !state.groqDown) engines.push(["groq", () => callGroq(cfg, prompt, f)]);
      for (const [name, call] of engines) {
        try {
          state.aiCalls++;
          const parsed = parseModelJson(await call());
          if (!parsed) continue;
          // fill gaps the model left with what the rules found
          return {
            ...parsed,
            property_type: parsed.property_type ?? rules.property_type,
            market_country: parsed.market_country ?? rules.market_country,
            market_city: parsed.market_city ?? rules.market_city,
            budget_min: parsed.budget_min ?? rules.budget_min,
            budget_max: parsed.budget_max ?? rules.budget_max,
            currency: parsed.currency ?? rules.currency,
            timeline: parsed.timeline ?? rules.timeline,
            summary: parsed.summary || rules.summary,
            language: parsed.language ?? rules.language,
            engine: name,
          };
        } catch {
          if (name === "gemini") state.geminiDown = true;
          else state.groqDown = true;
        }
      }
      return rules;
    },
  };
}
