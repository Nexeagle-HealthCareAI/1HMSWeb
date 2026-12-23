import { mergeFieldsWithDefaults, type PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';

// Customize pad (Doc Board S5a, D74, D75). Pure helpers: no stored key or data shape changes.
// The three-way choice is derived from the existing showInPad / showInPrint flags.

export type PadState = 'print' | 'pad' | 'hidden';

export interface PadRow {
  rowKey: string;
  /** Fixed display name (D59, D60, D74). Custom fields use their own label. */
  name: string;
  /** Stored field keys this row controls (written together). */
  keys: string[];
  /** D75: cannot be Hidden. */
  core?: boolean;
  /** Never printed: offers Pad only / Hidden. */
  noPrint?: boolean;
  custom?: boolean;
}

export interface PadLock {
  state: PadState;
  reason: string;
}

export const PAD_ROWS: PadRow[] = [
  { rowKey: 'chiefComplaint', name: 'Chief complaint', keys: ['chiefComplaint'], core: true },
  { rowKey: 'comorbidityHistory', name: 'Comorbidity and history', keys: ['history', 'comorbidity'], core: true },
  { rowKey: 'diagnosis', name: 'Diagnosis', keys: ['diagnosis'] },
  { rowKey: 'medications', name: 'Medicines', keys: ['medications'] },
  { rowKey: 'nonPharmacologicalAdvice', name: 'Advice', keys: ['nonPharmacologicalAdvice'] },
  { rowKey: 'followUp', name: 'Follow-up', keys: ['followUp'] },
  { rowKey: 'examination', name: 'Examination', keys: ['examination', 'systemicExamination'] },
  { rowKey: 'investigations', name: 'Investigations', keys: ['investigations'] },
  { rowKey: 'certificates', name: 'Certificates', keys: ['certificates'] },
  { rowKey: 'immunizations', name: 'Immunizations', keys: ['immunizations'] },
  { rowKey: 'privateNotes', name: 'Private notes', keys: ['privateNotes'], noPrint: true },
];

/** Options a row offers, in order. */
export function optionsFor(row: PadRow): PadState[] {
  if (row.noPrint) return ['pad', 'hidden'];
  if (row.core) return ['print', 'pad'];
  return ['print', 'pad', 'hidden'];
}

export function toState(f: Pick<PrescriptionFieldConfigItem, 'showInPad' | 'showInPrint'>): PadState {
  if (!f.showInPad) return 'hidden';
  return f.showInPrint ? 'print' : 'pad';
}

/** Rows to show: the fixed rows, then the doctor's custom fields. */
export function buildRows(fields: PrescriptionFieldConfigItem[]): PadRow[] {
  const custom: PadRow[] = fields
    .filter(f => !f.builtIn)
    .map(f => ({ rowKey: f.key, name: f.label, keys: [f.key], custom: true }));
  return [...PAD_ROWS, ...custom];
}

export function rowState(row: PadRow, fields: PrescriptionFieldConfigItem[]): PadState {
  const f = fields.find(x => x.key === row.keys[0]);
  return f ? toState(f) : 'print';
}

/** Returns a new field list with the row set to `state`. Illegal choices (Hidden on a core row, Print on a never-printed row) are ignored. */
export function applyState(
  fields: PrescriptionFieldConfigItem[],
  row: PadRow,
  state: PadState,
): PrescriptionFieldConfigItem[] {
  if (!optionsFor(row).includes(state) && !row.custom) return fields;
  return fields.map(f =>
    row.keys.includes(f.key)
      ? { ...f, showInPad: state !== 'hidden', showInPrint: state === 'print' }
      : f,
  );
}

// ---- S5b: content wins, custom fields, reset ----

/** Loose view of the consult data: only what "has content" needs. */
export interface PadContentSource {
  chiefComplaint?: string;
  history?: string;
  comorbidity?: string;
  examination?: string;
  systemicExamination?: string;
  diagnosis?: string;
  orders?: { investigations?: unknown[]; procedures?: unknown[] };
  medications?: unknown[];
  nonPharmacologicalAdvice?: unknown[];
  privateNotes?: unknown[];
  certificates?: unknown[];
  immunizations?: unknown[];
  followUp?: { followUpOn?: string; reason?: string; patientInstructions?: string; referralEnabled?: boolean };
}

const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const some = (v: unknown[] | undefined) => !!v && v.length > 0;

/** Stored field keys that have content in this consult (D75 "content wins"). */
export function hasContentByKey(d: PadContentSource, custom: Record<string, string> = {}): Set<string> {
  const out = new Set<string>();
  if (filled(d.chiefComplaint)) out.add('chiefComplaint');
  if (filled(d.history)) out.add('history');
  if (filled(d.comorbidity)) out.add('comorbidity');
  if (filled(d.examination)) out.add('examination');
  if (filled(d.systemicExamination)) out.add('systemicExamination');
  if (filled(d.diagnosis)) out.add('diagnosis');
  if (some(d.orders?.investigations)) out.add('investigations');
  if (some(d.orders?.procedures)) out.add('procedures');
  if (some(d.medications)) out.add('medications');
  if (some(d.nonPharmacologicalAdvice)) out.add('nonPharmacologicalAdvice');
  if (some(d.privateNotes)) out.add('privateNotes');
  if (some(d.certificates)) out.add('certificates');
  if (some(d.immunizations)) out.add('immunizations');
  const f = d.followUp;
  if (f && (filled(f.followUpOn) || filled(f.reason) || filled(f.patientInstructions) || f.referralEnabled)) out.add('followUp');
  Object.entries(custom).forEach(([k, v]) => { if (filled(v)) out.add(k); });
  return out;
}

/** True when the row is Hidden but has content now, so it stays for this patient. Core and locked rows never qualify. */
export function isKept(
  row: PadRow,
  fields: PrescriptionFieldConfigItem[],
  content: Set<string>,
  locks: Record<string, PadLock> = {},
): boolean {
  if (row.core || locks[row.rowKey]) return false;
  return rowState(row, fields) === 'hidden' && row.keys.some(k => content.has(k));
}

/** Stored keys of Hidden sections that have content: shown on the pad for this patient. */
export function keptKeys(fields: PrescriptionFieldConfigItem[], content: Set<string>): Set<string> {
  const out = new Set<string>();
  fields.forEach(f => { if (!f.showInPad && content.has(f.key)) out.add(f.key); });
  return out;
}

/** Stored keys that must also print for this patient (kept sections, except never-printed ones). */
export function keptPrintKeys(fields: PrescriptionFieldConfigItem[], content: Set<string>): string[] {
  const noPrint = new Set(PAD_ROWS.filter(r => r.noPrint).flatMap(r => r.keys));
  return [...keptKeys(fields, content)].filter(k => !noPrint.has(k));
}

const RESERVED_NAMES = ['history', 'comorbidity', 'vitals', 'past visits', 'complaint', 'medicine', 'medicines'];

export type NameError = 'empty' | 'used';

/** Checks a custom field name against standard names, other custom names and reserved words. */
export function checkName(fields: PrescriptionFieldConfigItem[], name: string, exceptKey?: string): NameError | null {
  const n = name.trim().toLowerCase();
  if (!n) return 'empty';
  if (RESERVED_NAMES.includes(n)) return 'used';
  if (PAD_ROWS.some(r => r.name.toLowerCase() === n)) return 'used';
  if (fields.some(f => f.key !== exceptKey && f.label.trim().toLowerCase() === n)) return 'used';
  return null;
}

export function newCustomKey(): string {
  return `cf_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** Adds a custom field (paragraph, pad and print, last in order). Returns the same list when the name is not allowed. */
export function addCustomField(
  fields: PrescriptionFieldConfigItem[],
  name: string,
  key: string = newCustomKey(),
): PrescriptionFieldConfigItem[] {
  if (checkName(fields, name)) return fields;
  const order = fields.reduce((m, f) => Math.max(m, f.order), -1) + 1;
  return [...fields, { key, label: name.trim(), type: 'paragraph', builtIn: false, showInPad: true, showInPrint: true, order }];
}

export function renameCustomField(fields: PrescriptionFieldConfigItem[], key: string, name: string): PrescriptionFieldConfigItem[] {
  const target = fields.find(f => f.key === key);
  if (!target || target.builtIn || checkName(fields, name, key)) return fields;
  return fields.map(f => (f.key === key ? { ...f, label: name.trim() } : f));
}

export function deleteCustomField(fields: PrescriptionFieldConfigItem[], key: string): PrescriptionFieldConfigItem[] {
  const target = fields.find(f => f.key === key);
  if (!target || target.builtIn) return fields;
  return fields.filter(f => f.key !== key);
}

/** Standard layout: built-ins back to defaults. Custom fields stay (Reset does not delete the doctor's own fields). */
export function resetLayout(fields: PrescriptionFieldConfigItem[]): PrescriptionFieldConfigItem[] {
  const custom = fields.filter(f => !f.builtIn);
  return [...mergeFieldsWithDefaults([]).filter(f => f.builtIn), ...custom];
}

/** Whether a row prints: On print, a locked "on print" row, or a kept section that has content. */
export function rowPrints(row: PadRow, fields: PrescriptionFieldConfigItem[], locks: Record<string, PadLock>, content: Set<string>): boolean {
  const lock = locks[row.rowKey];
  if (lock) return lock.state === 'print';
  if (rowState(row, fields) === 'print') return true;
  return !row.noPrint && isKept(row, fields, content, locks);
}
