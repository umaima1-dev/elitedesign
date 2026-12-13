// Removes personal details before any text is sent to an AI service (scope section 9).
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const HANDLE = /(^|[\s(])@[A-Za-z0-9_.]{2,}/g;
// 7+ digits, allowing spaces, dots, dashes, brackets and a leading +
const PHONE = /(?:\+|00)?\d[\d\s().-]{6,}\d/g;
const NAME_INTRO =
  /\b([Mm]y name is|I am|I'm|[Nn]ame\s*:|[Cc]all me)\s+(?:[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Dd]r\.?)?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g;

export function maskPII(text: string): string {
  return text
    .replace(EMAIL, "[EMAIL]")
    .replace(URL_RE, "[URL]")
    .replace(PHONE, (m) => (m.replace(/\D/g, "").length >= 7 ? "[PHONE]" : m))
    .replace(HANDLE, "$1[HANDLE]")
    .replace(NAME_INTRO, (_m, intro) => `${intro} [NAME]`);
}
