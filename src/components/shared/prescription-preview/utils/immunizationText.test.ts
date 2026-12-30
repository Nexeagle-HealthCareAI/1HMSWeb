import { describe, it, expect } from 'vitest';
import { immunizationPrintLines } from './immunizationText';

describe('immunizationPrintLines', () => {
  it('prints name, dose, status with date, next due and remarks', () => {
    expect(immunizationPrintLines([
      { name: 'Influenza', status: 'given', date: '2026-12-30', nextDueDate: '2027-12-30', doseNumber: 1, remarks: '' },
      { name: 'Hepatitis B', status: 'advised', date: '', nextDueDate: '', doseNumber: 0, remarks: 'Before travel' },
    ])).toEqual([
      'Influenza · Dose 1 · Given 30 Dec 2026 · Next due 30 Dec 2027',
      'Hepatitis B · Advised · Before travel',
    ]);
  });
  it('skips rows without a vaccine name', () => {
    expect(immunizationPrintLines([{ name: ' ', status: 'due', date: '', nextDueDate: '', doseNumber: 1, remarks: '' }])).toEqual([]);
    expect(immunizationPrintLines(undefined)).toEqual([]);
  });
});
