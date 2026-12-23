import type { PatientVitalsResponse } from '../../services/vitalsApi';

/** Vitals as the consult patient card edits them (all strings, as typed). */
export interface VitalsForm {
  bp: string; // "120/80"
  hr: string;
  temp: string;
  spo2: string;
  wt: string;
  ht: string;
  rr: string;
}

export const EMPTY_VITALS_FORM: VitalsForm = { bp: '', hr: '', temp: '', spo2: '', wt: '', ht: '', rr: '' };

const has = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && Number(v) !== 0;

/** Same rule as the pad: weight (kg) / height (m) squared, one decimal, 0 when not computable. */
export function calcBmi(weightKg: number, heightCm: number): number {
  if (!weightKg || !heightCm) return 0;
  const m = heightCm / 100;
  const bmi = weightKg / (m * m);
  return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : 0;
}

/** True when the API response holds at least one recorded value. */
export function hasAnyVitals(v?: PatientVitalsResponse | null): boolean {
  if (!v) return false;
  return Boolean(
    has(v.bp?.sys) || has(v.bp?.dia) || has(v.pulse) || has(v.tempC) ||
      has(v.spo2) || has(v.weightKg) || has(v.heightCm),
  );
}

export function formatBp(v?: PatientVitalsResponse | null): string {
  if (!v?.bp || (!has(v.bp.sys) && !has(v.bp.dia))) return '';
  return `${v.bp.sys ?? ''}/${v.bp.dia ?? ''}`;
}

/** Stored field is called tempC but the pad collects 98.6-style values; show the unit that fits the number. */
export function tempUnit(temp: number): '°F' | '°C' {
  return temp > 45 ? '°F' : '°C';
}

export interface VitalCell {
  key: 'bp' | 'hr' | 'temp' | 'spo2' | 'wt' | 'bmi';
  value: string;
  unit?: string;
}

/** The cells the card shows, skipping anything not recorded. */
export function vitalCells(v?: PatientVitalsResponse | null): VitalCell[] {
  if (!v) return [];
  const cells: VitalCell[] = [];
  const bp = formatBp(v);
  if (bp) cells.push({ key: 'bp', value: bp });
  if (has(v.pulse)) cells.push({ key: 'hr', value: String(v.pulse) });
  if (has(v.tempC)) cells.push({ key: 'temp', value: String(v.tempC), unit: tempUnit(Number(v.tempC)) });
  if (has(v.spo2)) cells.push({ key: 'spo2', value: String(v.spo2), unit: '%' });
  if (has(v.weightKg)) cells.push({ key: 'wt', value: String(v.weightKg), unit: 'kg' });
  const bmi = has(v.bmi) ? Number(v.bmi) : calcBmi(Number(v.weightKg) || 0, Number(v.heightCm) || 0);
  if (bmi > 0) cells.push({ key: 'bmi', value: String(bmi) });
  return cells;
}

export function toForm(v?: PatientVitalsResponse | null): VitalsForm {
  if (!v) return { ...EMPTY_VITALS_FORM };
  const s = (x: unknown) => (has(x) ? String(x) : '');
  return {
    bp: formatBp(v),
    hr: s(v.pulse),
    temp: s(v.tempC),
    spo2: s(v.spo2),
    wt: s(v.weightKg),
    ht: s(v.heightCm),
    rr: s(v.respiratoryRate),
  };
}

/** Same shape the existing save call (`appointments/patient-vitals`) already receives from the pad. */
export function toSavePayloadVitals(f: VitalsForm) {
  const [sysRaw, diaRaw] = (f.bp || '').split('/');
  const sys = Number(sysRaw);
  const dia = Number(diaRaw);
  const weightKg = Number(f.wt) || 0;
  const heightCm = Number(f.ht) || 0;
  return {
    bp: { sys: Number.isFinite(sys) ? sys : 0, dia: Number.isFinite(dia) ? dia : 0 },
    pulse: Number(f.hr) || 0,
    tempC: Number(f.temp) || 0,
    spo2: Number(f.spo2) || 0,
    heightCm,
    weightKg,
    bmi: calcBmi(weightKg, heightCm),
    respiratoryRate: Number(f.rr) || 0,
  };
}

/** Free-text allergy column ("Penicillin, Sulfa") to a clean list; "none known" style entries are dropped. */
export function allergyList(raw?: string | string[] | null): string[] {
  const parts = Array.isArray(raw) ? raw : (raw || '').split(',');
  return parts
    .map((s) => s.trim())
    .filter((s) => s && !/^(none|none known|nil|no known allergies?|nka|nkda|n\/a|-)$/i.test(s));
}

export function initials(name?: string): string {
  return (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function sexLabel(sex?: string): string {
  const s = (sex || '').trim().toLowerCase();
  if (s === 'm' || s === 'male') return 'Male';
  if (s === 'f' || s === 'female') return 'Female';
  return sex || '';
}
