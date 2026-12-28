import { describe, it, expect } from 'vitest';
import { sectionSummary } from './rxSheet';
import type { PadContentSource } from './padLayoutModel';

const data = {
  chiefComplaint: 'Sore throat',
  orders: { investigations: ['CBC', 'CRP'], procedures: [] },
  medications: [{ name: 'Paracetamol', dosage: '650', frequency: '1-0-1', duration: '3', durationUnit: 'days', instructions: 'After food' }],
} as unknown as PadContentSource;

describe('sectionSummary', () => {
  it('writes one line per section', () => {
    expect(sectionSummary('chiefComplaint', data)).toBe('Sore throat');
    expect(sectionSummary('investigations', data)).toBe('CBC, CRP');
    expect(sectionSummary('medications', data)).toBe('Paracetamol · 650 · 1-0-1 · 3 days · After food');
    expect(sectionSummary('procedures', data)).toBe('');
    expect(sectionSummary('cf_x', data, { cf_x: 'note' })).toBe('note');
  });
});
