import { describe, it, expect } from 'vitest';
import { sectionSummary, nextSectionId, letterheadMode, followUpDate, parseFollowUpText } from './rxSheet';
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

describe('nextSectionId', () => {
  const rows = [
    { id: 'diagnosis', order: 5 },
    { id: 'chiefComplaint', order: 1 },
    { id: 'examination', order: 3 },
    { id: 'medications', order: 8 },
  ];
  it('takes rows in page order, not DOM order', () => {
    expect(nextSectionId(rows, 'chiefComplaint')).toBe('examination');
    expect(nextSectionId(rows, 'examination')).toBe('diagnosis');
  });
  it('returns null after the last row or for an unknown row', () => {
    expect(nextSectionId(rows, 'medications')).toBeNull();
    expect(nextSectionId(rows, 'history')).toBeNull();
  });
});

describe('letterheadMode', () => {
  it('uses the system default when chosen, even with an uploaded file', () => {
    expect(letterheadMode({ uri: 'https://x/l.pdf', useSystemDefaultLetterhead: true })).toBe('text');
  });
  it('shows the uploaded letterhead', () => {
    expect(letterheadMode({ uri: 'https://x/l.pdf', useSystemDefaultLetterhead: false })).toBe('image');
  });
  it('is plain when Upload is chosen but nothing is uploaded, or settings are missing', () => {
    expect(letterheadMode({ uri: null, useSystemDefaultLetterhead: false })).toBe('plain');
    expect(letterheadMode(null)).toBe('plain');
  });
});

describe('followUpDate', () => {
  const from = new Date(2026, 11, 30); // 30 Dec 2026
  it('adds days across the year end', () => {
    expect(followUpDate({ days: 3 }, from)).toBe('2027-01-02');
    expect(followUpDate({ days: 14 }, from)).toBe('2027-01-13');
  });
  it('adds a month, keeping the day or the month end', () => {
    expect(followUpDate({ months: 1 }, from)).toBe('2027-01-30');
    expect(followUpDate({ months: 1 }, new Date(2027, 0, 31))).toBe('2027-02-28');
  });
});

describe('parseFollowUpText', () => {
  const from = new Date(2026, 11, 30);
  it('turns days, weeks and months into a date', () => {
    expect(parseFollowUpText('10 days', from)).toEqual({ kind: 'date', date: '2027-01-09' });
    expect(parseFollowUpText('3w', from)).toEqual({ kind: 'date', date: '2027-01-20' });
    expect(parseFollowUpText('2 months', from)).toEqual({ kind: 'date', date: '2027-02-28' });
  });
  it('knows SOS, keeps other text as the purpose, ignores empty', () => {
    expect(parseFollowUpText('SOS', from)).toEqual({ kind: 'sos' });
    expect(parseFollowUpText('BP check', from)).toEqual({ kind: 'reason', text: 'BP check' });
    expect(parseFollowUpText('  ', from)).toBeNull();
  });
});
