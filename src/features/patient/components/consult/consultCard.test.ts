import { describe, it, expect } from 'vitest';
import {
  allergyList,
  calcBmi,
  hasAnyVitals,
  initials,
  normalizeVitals,
  sexLabel,
  tempUnit,
  toForm,
  toSavePayloadVitals,
  vitalCells,
} from './consultCard';

describe('consultCard helpers', () => {
  it('computes BMI like the pad', () => {
    expect(calcBmi(81, 168)).toBe(28.7);
    expect(calcBmi(0, 168)).toBe(0);
    expect(calcBmi(60, 0)).toBe(0);
  });

  it('detects whether anything is recorded', () => {
    expect(hasAnyVitals(null)).toBe(false);
    expect(hasAnyVitals({ bp: { sys: 0, dia: 0 }, pulse: 0 })).toBe(false);
    expect(hasAnyVitals({ pulse: 72 })).toBe(true);
  });

  it('builds the card cells and skips unrecorded ones', () => {
    const cells = vitalCells({ bp: { sys: 138, dia: 86 }, pulse: 78, tempC: 98.4, spo2: 97, weightKg: 81, heightCm: 168 });
    expect(cells.map((c) => c.key)).toEqual(['bp', 'hr', 'temp', 'spo2', 'wt', 'bmi']);
    expect(cells[0].value).toBe('138/86');
    expect(cells[2].unit).toBe('°F');
    expect(cells[5].value).toBe('28.7');
    expect(vitalCells({ pulse: 70 }).map((c) => c.key)).toEqual(['hr']);
    expect(vitalCells(null)).toEqual([]);
  });

  it('picks the temperature unit that fits the number', () => {
    expect(tempUnit(98.6)).toBe('°F');
    expect(tempUnit(37)).toBe('°C');
  });

  it('round-trips the form into the existing save shape', () => {
    const form = toForm({ bp: { sys: 120, dia: 80 }, pulse: 72, tempC: 98.6, spo2: 98, weightKg: 62, heightCm: 160 });
    expect(form.bp).toBe('120/80');
    const p = toSavePayloadVitals(form);
    expect(p.bp).toEqual({ sys: 120, dia: 80 });
    expect(p.bmi).toBe(24.2);
    expect(toSavePayloadVitals({ ...form, bp: 'abc' }).bp).toEqual({ sys: 0, dia: 0 });
  });

  it('cleans the free-text allergy list', () => {
    expect(allergyList('Penicillin, Sulfa drugs')).toEqual(['Penicillin', 'Sulfa drugs']);
    expect(allergyList('None known')).toEqual([]);
    expect(allergyList('')).toEqual([]);
    expect(allergyList(undefined)).toEqual([]);
    expect(allergyList(['Dust', ' '])).toEqual(['Dust']);
  });

  it('formats name bits', () => {
    expect(initials('Meera Joshi')).toBe('MJ');
    expect(sexLabel('F')).toBe('Female');
    expect(sexLabel('male')).toBe('Male');
  });
});

describe('normalizeVitals', () => {
  it('reads the capital keys the API stores', () => {
    const v = normalizeVitals({ Bp: { Sys: 120, Dia: 80 }, Pulse: 96, TempC: 100.4, Spo2: 98, HeightCm: 160, WeightKg: 58 });
    expect(hasAnyVitals(v)).toBe(true);
    expect(vitalCells(v).map((c) => c.value)).toEqual(['120/80', '96', '100.4', '98', '58', '22.7']);
  });

  it('treats an empty response as nothing recorded', () => {
    expect(hasAnyVitals(normalizeVitals(null))).toBe(false);
  });
});
