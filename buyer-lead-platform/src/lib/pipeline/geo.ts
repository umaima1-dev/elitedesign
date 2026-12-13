import type { Region } from "../types";

interface Place { country: string; city?: string; words: string[] }

// Word lists are matched case-insensitively; Arabic terms are matched as substrings.
const PLACES: Place[] = [
  { country: "AE", city: "Dubai", words: ["dubai", "دبي"] },
  { country: "AE", city: "Abu Dhabi", words: ["abu dhabi", "أبوظبي", "ابوظبي"] },
  { country: "AE", city: "Sharjah", words: ["sharjah", "الشارقة"] },
  { country: "AE", city: "Ajman", words: ["ajman", "عجمان"] },
  { country: "AE", city: "Ras Al Khaimah", words: ["ras al khaimah", "rak", "رأس الخيمة"] },
  { country: "AE", words: ["uae", "u.a.e", "emirates", "الإمارات", "الامارات", "fujairah", "umm al quwain"] },
  { country: "SA", city: "Riyadh", words: ["riyadh", "الرياض"] },
  { country: "SA", city: "Jeddah", words: ["jeddah", "جدة"] },
  { country: "SA", words: ["saudi", "ksa", "dammam", "السعودية", "المملكة العربية السعودية"] },
  { country: "QA", city: "Doha", words: ["doha", "الدوحة"] },
  { country: "QA", words: ["qatar", "قطر", "lusail"] },
  { country: "KW", words: ["kuwait", "الكويت"] },
  { country: "BH", words: ["bahrain", "manama", "البحرين"] },
  { country: "OM", words: ["oman", "muscat", "مسقط", "سلطنة عمان"] },
  { country: "GB", city: "London", words: ["london"] },
  { country: "GB", city: "Manchester", words: ["manchester"] },
  { country: "GB", words: ["uk", "u.k", "united kingdom", "england", "scotland", "wales", "northern ireland", "birmingham", "leeds", "glasgow", "edinburgh", "liverpool"] },
  { country: "US", words: ["usa", "u.s.a", "united states", "california", "texas", "florida", "new york", "miami", "los angeles", "las vegas", "houston", "atlanta", "chicago", "arizona", "seattle", "san diego", "orlando", "dallas"] },
  { country: "AU", city: "Sydney", words: ["sydney"] },
  { country: "AU", city: "Melbourne", words: ["melbourne"] },
  { country: "AU", city: "Brisbane", words: ["brisbane"] },
  { country: "AU", city: "Perth", words: ["perth"] },
  { country: "AU", words: ["australia", "adelaide", "queensland", "new south wales", "victoria", "canberra", "gold coast"] },
];

const REGION_OF: Record<string, Region> = {
  AE: "UAE", SA: "GCC", QA: "GCC", KW: "GCC", BH: "GCC", OM: "GCC", GB: "UK", US: "US", AU: "AU",
};

export function regionOf(country: string | null | undefined): Region | null {
  return country ? REGION_OF[country.toUpperCase()] ?? null : null;
}

function has(text: string, w: string): boolean {
  if (/[^\x00-\x7f]/.test(w)) return text.includes(w);
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, "i").test(text);
}

export function detectPlace(text: string): { country: string | null; city: string | null } {
  const t = text.toLowerCase();
  let country: string | null = null;
  let city: string | null = null;
  for (const p of PLACES) {
    if (p.words.some((w) => has(t, w.toLowerCase()))) {
      if (!country) country = p.country;
      if (p.country === country && p.city && !city) city = p.city;
      if (country && city) break;
    }
  }
  return { country, city };
}

export function detectLanguage(text: string): "en" | "ar" | "ur" {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (!letters) return "en";
  const arabic = (letters.match(/[؀-ۿ]/g) || []).length;
  if (arabic / letters.length < 0.3) return "en";
  return /[ٹڈڑںےگچپکھ]/.test(text) ? "ur" : "ar";
}

/** Region keys covered by the active targets, e.g. ["UAE","GCC"]. CROSS means "any contact country". */
export function marketAllowed(country: string | null, regions: Region[]): boolean {
  const r = regionOf(country);
  if (!r) return false;
  return regions.includes(r);
}
