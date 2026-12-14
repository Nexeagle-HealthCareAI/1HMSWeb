import { describe, it, expect } from 'vitest';
import en from '@/i18n/locales/en.json';
import { CLINIC_TYPES, hospitalTypeOptions, normalizeHospitalType } from './hospitalTypes';

const t = (key: string) =>
  String(key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en) ?? key);
const values = (saved: string) => hospitalTypeOptions(saved, t).map(option => option.value);

describe('hospital types, one list for sign-up and Settings', () => {
  it('shows every type picked at sign-up', () => {
    for (const type of CLINIC_TYPES) {
      expect(normalizeHospitalType(type.value)).toBe(type.value);
      expect(values(type.value)).toContain(type.value);
      expect(values(type.value)).toHaveLength(CLINIC_TYPES.length);
    }
  });

  it('has a label for every type', () => {
    for (const option of hospitalTypeOptions('', t)) expect(option.label).not.toContain('onboarding.');
  });

  it('reads the codes Settings saved before as the matching type', () => {
    expect(normalizeHospitalType('clinic')).toBe('Clinic');
    expect(normalizeHospitalType('multispecialityHospital')).toBe('Multispeciality Hospital');
    expect(normalizeHospitalType('superSpecialityHospital')).toBe('Super Speciality Hospital');
    expect(normalizeHospitalType('nursingHome')).toBe('Nursing Home');
  });

  it('keeps an older type with no equivalent, instead of leaving the box blank', () => {
    for (const saved of ['polyclinic', 'generalHospital', 'Medical Center', 'Diagnostic Center']) {
      expect(normalizeHospitalType(saved)).toBe(saved);
      expect(values(saved)).toContain(saved);
    }
    expect(hospitalTypeOptions('polyclinic', t).at(-1)).toEqual({ value: 'polyclinic', label: 'Polyclinic' });
  });

  it('adds nothing for a clinic with no type yet', () => {
    expect(values('')).toHaveLength(CLINIC_TYPES.length);
  });
});
