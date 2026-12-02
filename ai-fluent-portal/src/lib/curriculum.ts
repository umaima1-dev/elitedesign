export const SECTIONS = [
  { name: "Foundations", from: 1, to: 2 },
  { name: "Claude In Real Work", from: 3, to: 7 },
  { name: "Claude Code And AI Agents", from: 8, to: 11 },
  { name: "Build Your Own AI Toolkit", from: 12, to: 14 },
] as const;

export function sectionFor(day: number) {
  return SECTIONS.find((s) => day >= s.from && day <= s.to) ?? SECTIONS[SECTIONS.length - 1];
}

export const TRACKS = [
  { id: "students", label: "Students", blurb: "Study guides, research and presentations" },
  { id: "professionals", label: "Professionals", blurb: "Reports, briefings and daily admin" },
  { id: "business_owners", label: "Business owners", blurb: "Leads, outreach, content and systems" },
  { id: "creators", label: "Creators", blurb: "Scripts, carousels and editing" },
] as const;

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "AI Fluent";
export const BRAND = "AI Savvy Founders";
