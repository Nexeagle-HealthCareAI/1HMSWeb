import type { PadContentSource } from './padLayoutModel';

/** Sections that start as a "+ link" and become a row once opened or filled. */
export const OPTIONAL_SECTIONS = new Set([
  'comorbidity', 'systemicExamination', 'procedures', 'privateNotes', 'certificates', 'immunizations', 'attachments',
]);

type Item = Record<string, unknown>;
const list = (v: unknown): Item[] => (Array.isArray(v) ? (v as Item[]) : []);
const join = (parts: unknown[], sep: string): string => parts.filter(Boolean).join(sep);

/** The text a closed row shows. Empty string when the section has nothing. */
export function sectionSummary(key: string, data: PadContentSource, custom: Record<string, string> = {}): string {
  if (key.startsWith('cf_')) return custom[key] ?? '';
  const d = data as unknown as Record<string, unknown>;
  const orders = (d.orders ?? {}) as Record<string, unknown>;
  switch (key) {
    case 'investigations':
    case 'procedures':
      return join(list(orders[key]) as unknown[], ', ');
    case 'medications':
      return list(d.medications)
        .map((m) => join([m.name, m.dosage, m.frequency, m.duration ? `${m.duration} ${m.durationUnit ?? ''}`.trim() : '', m.instructions], ' · '))
        .filter(Boolean)
        .join('\n');
    case 'nonPharmacologicalAdvice':
      return join(list(d[key]).map((a) => a.advice), ', ');
    case 'privateNotes':
      return join(list(d[key]).map((a) => a.content), '\n');
    case 'certificates':
      return join(list(d[key]).map((c) => c.type), ', ');
    case 'immunizations':
      return join(list(d[key]).map((i) => i.name), ', ');
    case 'attachments': {
      const count = list(d[key]).length;
      return count ? `${count} file(s)` : '';
    }
    case 'followUp': {
      const f = (d.followUp ?? {}) as Item;
      return join([f.followUpOn, f.reason], ' · ');
    }
    default:
      return typeof d[key] === 'string' ? (d[key] as string) : '';
  }
}

/** A shown pad row and its place on the page (its CSS order). */
export interface RowPlace {
  id: string;
  order: number;
}

/**
 * Consult pad redesign: the row that opens after `current` when the doctor presses Enter on an
 * empty box or Next. Rows are taken in page order; ties keep their DOM order. Null at the end.
 */
export function nextSectionId(rows: RowPlace[], current: string): string | null {
  const sorted = rows
    .map((r, i) => ({ ...r, i }))
    .sort((a, b) => a.order - b.order || a.i - b.i);
  const at = sorted.findIndex((r) => r.id === current);
  if (at < 0) return null;
  return sorted[at + 1]?.id ?? null;
}

/**
 * What the page header shows, matching the print: the uploaded letterhead as an image, the
 * system default built from hospital and doctor details, or (letterhead set to Upload but no file)
 * the same text with a note that the print has no header.
 */
export type LetterheadMode = 'image' | 'text' | 'plain';
export function letterheadMode(settings: { uri?: string | null; useSystemDefaultLetterhead?: boolean | null } | null | undefined): LetterheadMode {
  if (settings?.useSystemDefaultLetterhead) return 'text';
  if (settings?.uri) return 'image';
  return 'plain';
}

/** Follow-up quick picks (consult pad redesign): days or months ahead of `from`, as yyyy-mm-dd in local time. */
export const FOLLOW_UP_QUICK: Array<{ key: string; label: string; days?: number; months?: number }> = [
  { key: 'fu3d', label: '3 days', days: 3 },
  { key: 'fu5d', label: '5 days', days: 5 },
  { key: 'fu1w', label: '1 week', days: 7 },
  { key: 'fu2w', label: '2 weeks', days: 14 },
  { key: 'fu1m', label: '1 month', months: 1 },
];
export function followUpDate(step: { days?: number; months?: number }, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (step.days) d.setDate(d.getDate() + step.days);
  if (step.months) {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + step.months);
    // Keep the day, or the month's last day when it is shorter (31 Jan + 1 month = 28/29 Feb).
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
  }
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Five common certificate types shown as chips above the full type list. */
export const COMMON_CERTIFICATE_TYPES: Array<{ code: string; key: string; label: string }> = [
  { code: 'SICK_LEAVE', key: 'certSickLeave', label: 'Sick leave' },
  { code: 'FIT_TO_JOIN', key: 'certFitToJoin', label: 'Fit to join' },
  { code: 'BED_REST', key: 'certBedRest', label: 'Bed rest' },
  { code: 'UNFIT_FOR_DUTY', key: 'certUnfit', label: 'Unfit for duty' },
  { code: 'MEDICAL_SUMMARY', key: 'certSummary', label: 'Medical summary' },
];

/**
 * Follow-up typing box (consult pad redesign): "10 days", "3 w", "2 months", "sos" set the date
 * (or SOS); anything else is kept as the follow-up purpose.
 */
export type FollowUpTyped = { kind: 'date'; date: string } | { kind: 'sos' } | { kind: 'reason'; text: string } | null;
export function parseFollowUpText(raw: string, from: Date = new Date()): FollowUpTyped {
  const text = raw.trim();
  if (!text) return null;
  if (/^sos\b/i.test(text)) return { kind: 'sos' };
  const m = text.match(/^(\d{1,3})\s*(d|day|days|w|wk|week|weeks|m|mo|month|months)$/i);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    if (unit.startsWith('m')) return { kind: 'date', date: followUpDate({ months: n }, from) };
    return { kind: 'date', date: followUpDate({ days: unit.startsWith('w') ? n * 7 : n }, from) };
  }
  return { kind: 'reason', text };
}
