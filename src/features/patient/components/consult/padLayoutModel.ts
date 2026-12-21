import type { PrescriptionFieldConfigItem } from '@/features/prescription/services/prescriptionFieldLayoutApi';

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

/** Rows to show: the fixed rows, then the doctor's custom fields (state change only in 5a). */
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
