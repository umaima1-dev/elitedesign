import ExcelJS from "exceljs";
import Papa from "papaparse";
import { detectPlace } from "./pipeline/geo";
import type { Candidate } from "./types";

export interface ImportRow {
  name?: string; phone?: string; email?: string; requirement?: string;
  market_country?: string; market_city?: string; property_type?: string;
  budget_min?: string; budget_max?: string; currency?: string; timeline?: string; source?: string; date?: string;
}

const ALIASES: Record<string, keyof ImportRow> = {
  name: "name", "buyer name": "name", "full name": "name",
  phone: "phone", mobile: "phone", "phone number": "phone", whatsapp: "phone",
  email: "email", "e-mail": "email",
  requirement: "requirement", summary: "requirement", message: "requirement", notes: "requirement", "requirement summary": "requirement",
  "market country": "market_country", country: "market_country", "market city": "market_city", city: "market_city", area: "market_city",
  "property type": "property_type", type: "property_type",
  "budget min": "budget_min", "budget max": "budget_max", budget: "budget_max", currency: "currency", timeline: "timeline",
  source: "source", date: "date", "date posted": "date",
};

function mapRow(raw: Record<string, unknown>): ImportRow {
  const out: ImportRow = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = ALIASES[k.trim().toLowerCase()];
    if (key && v !== null && v !== undefined && String(v).trim() !== "") out[key] = String(v).trim();
  }
  return out;
}

export async function parseImport(buf: Buffer, filename: string): Promise<ImportRow[]> {
  if (/\.xlsx$/i.test(filename)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const header = (ws.getRow(1).values as unknown[]).slice(1).map((h) => String(h ?? ""));
    const rows: ImportRow[] = [];
    ws.eachRow((row, i) => {
      if (i === 1) return;
      const obj: Record<string, unknown> = {};
      (row.values as unknown[]).slice(1).forEach((v, idx) => {
        const cell = v && typeof v === "object" && "text" in (v as object) ? (v as { text: string }).text : v;
        obj[header[idx]] = cell;
      });
      rows.push(mapRow(obj));
    });
    return rows;
  }
  const parsed = Papa.parse<Record<string, unknown>>(buf.toString("utf8").replace(/^﻿/, ""), { header: true, skipEmptyLines: true });
  return parsed.data.map(mapRow);
}

const num = (s?: string) => {
  if (!s) return null;
  const n = Number(s.replace(/[, ]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export function rowToCandidate(r: ImportRow, basisNote: string, now = new Date()): Candidate | null {
  const mc = r.market_country?.trim();
  const country = mc ? (/^[A-Za-z]{2}$/.test(mc) ? mc.toUpperCase() : detectPlace(mc).country) : null;
  const text = [r.requirement, r.market_city, r.market_country].filter(Boolean).join(". ");
  if (!r.phone && !r.email) return null;
  return {
    origin: "import",
    platform: r.source || "staff import",
    url: null,
    postedAt: r.date && Number.isFinite(Date.parse(r.date)) ? new Date(r.date).toISOString() : null,
    name: r.name ?? null,
    text: text || "Property buyer enquiry (imported)",
    phoneRaw: r.phone ?? null,
    emailRaw: r.email ?? null,
    fields: {
      is_buyer: true, seller_or_agent: false, spam: false, intent: 0.75, genuine: 0.8,
      ...(r.property_type ? { property_type: r.property_type.toLowerCase() } : {}),
      ...(country ? { market_country: country } : {}),
      ...(r.market_city ? { market_city: r.market_city } : {}),
      budget_min: num(r.budget_min), budget_max: num(r.budget_max),
      ...(r.currency ? { currency: r.currency.toUpperCase().slice(0, 3) } : {}),
      ...(r.timeline ? { timeline: r.timeline } : {}),
    },
    consent: { basis: "staff_import", wording_version: null, note: basisNote, at: now.toISOString() },
  };
}
