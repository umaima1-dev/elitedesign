import { createHash } from "node:crypto";
import { findPhoneNumbersInText, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export interface PhoneResult {
  e164: string | null;
  country: string | null;
  found: boolean; // something that looks like a number was present
  valid: boolean;
}

export function checkPhone(raw: string | null | undefined, defaultCountry?: string | null): PhoneResult {
  if (!raw || !raw.trim()) return { e164: null, country: null, found: false, valid: false };
  const dc = (defaultCountry || undefined) as CountryCode | undefined;
  const p = parsePhoneNumberFromString(raw.trim(), dc);
  if (p && p.isValid()) return { e164: p.number, country: p.country ?? null, found: true, valid: true };
  return { e164: null, country: null, found: true, valid: false };
}

/** Find phone numbers written in free text. Returns the first valid one, or notes an invalid candidate. */
export function phoneFromText(text: string, defaultCountry?: string | null): PhoneResult {
  const dc = (defaultCountry || undefined) as CountryCode | undefined;
  let sawCandidate = false;
  try {
    const found = findPhoneNumbersInText(text, dc);
    for (const f of found) {
      sawCandidate = true;
      if (f.number.isValid()) {
        return { e164: f.number.number, country: f.number.country ?? null, found: true, valid: true };
      }
    }
  } catch {
    /* fall through */
  }
  // digit-run that looks like a phone but was not recognised as valid
  if (!sawCandidate && /(?:\+|00)\d[\d\s().-]{7,}\d/.test(text)) sawCandidate = true;
  return { e164: null, country: null, found: sawCandidate, valid: false };
}

export function emailFromText(text: string): string | null {
  const m = text.match(EMAIL);
  return m ? m[0].toLowerCase() : null;
}

export function validEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const e = raw.trim().toLowerCase();
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) ? e : null;
}

export function hashValue(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}
