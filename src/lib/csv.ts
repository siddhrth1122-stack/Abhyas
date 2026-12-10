import { IST_OFFSET_MS } from "./time/ist";

// Pure RFC 4180 encoder for the CSV export (spec 5.8, OQ-20, architecture R2-8.3): fields with comma, quote, CR or
// LF are quoted with inner quotes doubled; CRLF line ends; no BOM.
export const CSV_HEADER = ["staff", "situation", "persona", "score", "pass", "date", "duration_sec"] as const;

export function csvField(value: string | number | boolean): string {
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function encodeCsv(rows: ReadonlyArray<ReadonlyArray<string | number | boolean>>): string {
  return rows.map((r) => r.map(csvField).join(",") + "\r\n").join("");
}

// ISO 8601 instant as IST wall time with the +05:30 offset, e.g. 2026-12-10T12:00:00+05:30.
export function istIso(iso: string): string {
  const shifted = new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString();
  return `${shifted.slice(0, 19)}+05:30`;
}
