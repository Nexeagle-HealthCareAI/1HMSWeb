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
