import type { Classification } from "../types";
import { detectLanguage, detectPlace } from "./geo";
import { maskPII } from "./mask";

const BUY_STRONG =
  /\b(want to buy|looking to buy|looking for .{0,40}\bto buy|interested in buy(ing)?|wish to buy|planning to buy|need to buy|in the market to buy|looking to purchase|want to purchase|buyer looking|i(?:'m| am) buying|ready to buy|cash buyer)\b|أريد شراء|ارغب في شراء|أبحث عن شراء|ابحث عن شراء|مطلوب للشراء|خریدنا چاہتا|خریدنے کا ارادہ|خریدنا چاہتی/i;
const BUY_MEDIUM =
  /\b(buy|buying|purchase|purchasing|invest(?:ing|or|ment)?|looking for (?:a |an )?(?:\d\s?(?:br|bed|bedroom)\s)?(?:villa|apartment|flat|townhouse|penthouse|land|plot|property|house|office|shop))\b|شراء|للشراء|خریدنا|خریدنے/i;
const BUDGET_WORD = /\b(budget|up to|max(?:imum)?|around|approx)\b|ميزانية|بجٹ/i;

const SELLER_AGENT =
  /\b(we offer|we are offering|we have (?:a )?(?:range|many|several|exclusive)|available (?:now )?for sale|for sale by|our (?:properties|projects|portfolio|listings|team|agents?)|real estate (?:company|agency|broker)|property (?:consultant|advisor|broker)|licensed (?:agent|broker)|rera (?:no|number|permit)|brn\s*[:#]?\s*\d+|dld permit|call us|contact us|whatsapp us|dm us|book (?:a )?viewing|off[- ]plan (?:launch|offer)|brand new (?:villa|apartment|project)|starting from (?:aed|sar|usd|gbp)|handover (?:in|on|20\d\d)|post[- ]handover payment|golden visa (?:offer|package)|limited (?:time )?offer|exclusive (?:listing|deal))\b|للبيع من قبل|نحن نقدم|تواصل معنا|اتصل بنا/i;
const AGENT_SELF = /\b(i am an? (?:real estate )?(?:agent|broker|consultant)|as an? (?:agent|broker)|my (?:clients?|listings?))\b/i;
const RENTER =
  /\b(for rent|to rent|looking to rent|want to rent|need to rent|rental|rent a|tenant|lease|to let|yearly rent|monthly rent)\b|للإيجار|ايجار|إيجار|کرایہ/i;
const SPAM =
  /\b(click here|earn (?:money|\$)|make money|crypto|bitcoin|forex|binary options|casino|betting|loan offer|viagra|work from home|guaranteed returns?|double your|investment scheme|telegram\.me|t\.me\/|free gift|winner)\b/i;

export interface FilterVerdict {
  drop: boolean;
  reason: string | null;
}

export function filterPost(text: string): FilterVerdict {
  const t = text.trim();
  if (t.length < 25) return { drop: true, reason: "too_short" };
  if (SPAM.test(t) || (t.match(/https?:\/\//g) || []).length > 3) return { drop: true, reason: "spam" };
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length > 40 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6) {
    return { drop: true, reason: "spam" };
  }
  if (AGENT_SELF.test(t) || SELLER_AGENT.test(t)) return { drop: true, reason: "seller_or_agent" };
  const buys = BUY_STRONG.test(t) || BUY_MEDIUM.test(t);
  if (RENTER.test(t) && !buys) return { drop: true, reason: "renter_only" };
  if (!buys) return { drop: true, reason: "no_buying_intent" };
  return { drop: false, reason: null };
}

const TYPES: Array<[string, RegExp]> = [
  ["penthouse", /\bpenthouse\b/i],
  ["villa", /\bvilla\b|فيلا|ولا/i],
  ["townhouse", /\btown ?house\b|تاون هاوس/i],
  ["apartment", /\b(apartment|flat|condo|unit|studio|\d\s?(?:br|bhk|bed(?:room)?s?))\b|شقة|شقق|فلیٹ/i],
  ["land", /\b(land|plot)\b|أرض|ارض|پلاٹ/i],
  ["office", /\boffice\b|مكتب/i],
  ["commercial", /\b(commercial|shop|retail|warehouse|showroom)\b|تجاري|محل/i],
];

export function detectPropertyType(text: string): string | null {
  for (const [name, re] of TYPES) if (re.test(text)) return name;
  return null;
}

const CUR = "AED|SAR|QAR|KWD|BHD|OMR|GBP|USD|AUD|US\\$|A\\$|£|\\$|dirhams?|dhs?|riyals?|pounds?|dollars?|درهم|ريال|دولار";
const SUF = "k|m|mn|million|thousand|مليون";
const TOKEN = new RegExp(
  `(?:(${CUR})\\s?)?(\\d[\\d,]*(?:\\.\\d+)?)\\s?(${SUF})?\\b\\s?(?:(${CUR})\\b)?`,
  "giu",
);

function curCode(c: string): string {
  const x = c.toLowerCase().replace(/\s/g, "");
  if (["aed", "dirham", "dirhams", "dh", "dhs", "درهم"].includes(x)) return "AED";
  if (["sar", "riyal", "riyals", "ريال"].includes(x)) return "SAR";
  if (x === "qar") return "QAR";
  if (x === "kwd") return "KWD";
  if (x === "bhd") return "BHD";
  if (x === "omr") return "OMR";
  if (["gbp", "£", "pound", "pounds"].includes(x)) return "GBP";
  if (["aud", "a$"].includes(x)) return "AUD";
  return "USD"; // usd, $, us$, dollars
}

function mult(s: string | undefined): number {
  if (!s) return 1;
  const x = s.toLowerCase();
  if (x === "k" || x === "thousand") return 1e3;
  return 1e6;
}

interface Tok { value: number; suffix?: string; cur?: string; start: number; end: number }

export function parseBudget(text: string): { min: number | null; max: number | null; currency: string | null } {
  const toks: Tok[] = [];
  for (const m of text.matchAll(TOKEN)) {
    const num = parseFloat((m[2] || "").replace(/,/g, ""));
    if (!Number.isFinite(num)) continue;
    const cur = m[1] || m[4];
    toks.push({ value: num, suffix: m[3], cur: cur ? curCode(cur) : undefined, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  const picked: Tok[] = [];
  toks.forEach((t, i) => {
    const prev = toks[i - 1];
    const next = toks[i + 1];
    const joinsPrev = prev && /^\s*(?:-|–|—|to|and|الى|إلى)\s*$/i.test(text.slice(prev.end, t.start));
    const joinsNext = next && /^\s*(?:-|–|—|to|and|الى|إلى)\s*$/i.test(text.slice(t.end, next.start));
    if (t.cur || (joinsPrev && prev?.cur) || (joinsNext && next?.cur)) picked.push(t);
  });
  if (!picked.length) return { min: null, max: null, currency: null };
  const cur = picked.find((t) => t.cur)?.cur ?? null;
  const vals = picked.slice(0, 2).map((t, i, arr) => {
    let suffix = t.suffix;
    const other = arr[1 - i];
    if (!suffix && other?.suffix && t.value < 1000) suffix = other.suffix; // "1.5-2M"
    return t.value * mult(suffix);
  });
  if (vals.length === 1) return { min: null, max: vals[0], currency: cur };
  return { min: Math.min(...vals), max: Math.max(...vals), currency: cur };
}

export function detectTimeline(text: string): string | null {
  if (/\b(asap|immediately|urgent(?:ly)?|right away)\b/i.test(text)) return "immediately";
  const within = text.match(/\bwithin\s+(?:the next\s+)?(\d+)\s*(day|week|month|year)s?\b/i);
  if (within) return `within ${within[1]} ${within[2].toLowerCase()}${within[1] === "1" ? "" : "s"}`;
  const np = text.match(/\b(next|this)\s+(month|quarter|year)\b/i);
  if (np) return `${np[1].toLowerCase()} ${np[2].toLowerCase()}`;
  const by = text.match(/\bby\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(?:20\d\d)?)/i);
  if (by) return `by ${by[1].trim()}`;
  return null;
}

/** Offline classifier. Also used to fill gaps left by an AI answer. */
export function classifyByRules(text: string): Classification {
  const strong = BUY_STRONG.test(text);
  const medium = BUY_MEDIUM.test(text);
  const place = detectPlace(text);
  const b = parseBudget(text);
  const seller = SELLER_AGENT.test(text) || AGENT_SELF.test(text);
  const urls = (text.match(/https?:\/\//g) || []).length;
  let intent = strong ? 0.9 : medium ? 0.55 : 0.1;
  if (BUDGET_WORD.test(text) && (strong || medium)) intent = Math.min(1, intent + 0.1);
  let genuine = seller ? 0 : 0.8;
  if (urls > 1) genuine = Math.min(genuine, 0.5);
  if (text.trim().length < 40) genuine = Math.min(genuine, 0.4);
  const summary = maskPII(text).replace(/\s+/g, " ").trim().slice(0, 200);
  return {
    is_buyer: (strong || medium) && !seller,
    seller_or_agent: seller,
    spam: SPAM.test(text),
    intent,
    genuine,
    property_type: detectPropertyType(text),
    market_country: place.country,
    market_city: place.city,
    budget_min: b.min,
    budget_max: b.max,
    currency: b.currency,
    timeline: detectTimeline(text),
    summary,
    language: detectLanguage(text),
    engine: "rules",
  };
}
