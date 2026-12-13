import ExcelJS from "exceljs";
import type { Lead, Source } from "./types";

export const COLUMNS = [
  "Buyer name", "Phone", "Email", "Market country", "Market city/area", "Property type",
  "Budget min", "Budget max", "Currency", "Timeline", "Requirement summary",
  "Source platform", "Source date", "Source reference", "Consent/basis", "Quality score", "Status",
] as const;

/** Neutralise spreadsheet formulas. A real phone number (+9715…) is left alone. */
export function safeCell(v: string | number | null | undefined, kind: "text" | "phone" = "text"): string | number {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return v;
  if (kind === "phone" && /^\+\d{7,15}$/.test(v)) return v;
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function leadRow(l: Lead, sources: Source[]): Array<string | number> {
  const src = sources.find((s) => s.domain === l.source_platform);
  const ref = l.source_url && (l.origin !== "web" || src?.export_reference) ? l.source_url : "";
  const basis = `${l.consent.basis}${l.consent.wording_version ? ` v${l.consent.wording_version}` : ""} ${l.consent.at.slice(0, 16)}`;
  return [
    safeCell(l.buyer_name), safeCell(l.phone_e164, "phone"), safeCell(l.email),
    safeCell(l.market_country), safeCell(l.market_city), safeCell(l.property_type),
    safeCell(l.budget_min), safeCell(l.budget_max), safeCell(l.currency), safeCell(l.timeline),
    safeCell(l.summary), safeCell(l.source_platform), safeCell(l.source_date?.slice(0, 10) ?? l.created_at.slice(0, 10)),
    safeCell(ref), safeCell(basis), l.score, l.decision === "approved" ? "Approved" : "Qualified",
  ];
}

function csvEscape(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** UTF-8 with BOM and CRLF so Excel opens it unchanged. */
export function buildCsv(leads: Lead[], sources: Source[]): string {
  const lines = [COLUMNS.join(","), ...leads.map((l) => leadRow(l, sources).map(csvEscape).join(","))];
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export async function buildXlsx(leads: Lead[], sources: Source[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Leads");
  ws.addRow([...COLUMNS]).font = { bold: true };
  for (const l of leads) ws.addRow(leadRow(l, sources));
  ws.columns.forEach((c) => (c.width = 20));
  ws.getColumn(2).numFmt = "@";
  return Buffer.from(await wb.xlsx.writeBuffer());
}
