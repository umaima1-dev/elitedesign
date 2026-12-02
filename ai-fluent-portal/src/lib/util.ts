export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function studentEmail(username: string): string {
  const domain = process.env.STUDENT_EMAIL_DOMAIN || "students.aisavvyfounders.com";
  return `${username.trim().toLowerCase()}@${domain}`;
}

export function cleanUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

const ADJ = ["bright", "calm", "swift", "bold", "keen", "warm", "sharp", "lucky", "clever", "steady"];
const NOUN = ["falcon", "maple", "comet", "harbor", "lotus", "ember", "willow", "summit", "river", "cedar"];

export function generatePassword(): string {
  const r = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return `${cap(ADJ[r(ADJ.length)])}-${cap(NOUN[r(NOUN.length)])}-${1000 + r(9000)}`;
}
