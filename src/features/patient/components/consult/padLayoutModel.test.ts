import { describe, it, expect } from 'vitest';
import { mergeFieldsWithDefaults } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { PAD_ROWS, applyState, optionsFor, rowState, toState } from './padLayoutModel';

const row = (k: string) => PAD_ROWS.find(r => r.rowKey === k)!;

describe('padLayoutModel', () => {
  it('maps flags to the three states and back', () => {
    expect(toState({ showInPad: true, showInPrint: true })).toBe('print');
    expect(toState({ showInPad: true, showInPrint: false })).toBe('pad');
    expect(toState({ showInPad: false, showInPrint: true })).toBe('hidden');
    const f = mergeFieldsWithDefaults([]);
    const out = applyState(f, row('nonPharmacologicalAdvice'), 'pad');
    expect(rowState(row('nonPharmacologicalAdvice'), out)).toBe('pad');
  });
  it('core rows never offer Hidden and ignore it', () => {
    expect(optionsFor(row('chiefComplaint'))).toEqual(['print', 'pad']);
    const f = mergeFieldsWithDefaults([]);
    expect(applyState(f, row('chiefComplaint'), 'hidden')).toBe(f);
  });
  it('Comorbidity and history writes both stored keys', () => {
    const out = applyState(mergeFieldsWithDefaults([]), row('comorbidityHistory'), 'pad');
    expect(out.filter(x => ['history', 'comorbidity'].includes(x.key)).every(x => x.showInPad && !x.showInPrint)).toBe(true);
  });
  it('Private notes can never be On print', () => {
    expect(optionsFor(row('privateNotes'))).toEqual(['pad', 'hidden']);
    const f = mergeFieldsWithDefaults([]);
    expect(applyState(f, row('privateNotes'), 'print')).toBe(f);
  });
  it('Hidden keeps stored keys and order', () => {
    const f = mergeFieldsWithDefaults([]);
    const out = applyState(f, row('immunizations'), 'hidden');
    expect(out.map(x => x.key)).toEqual(f.map(x => x.key));
    expect(out.find(x => x.key === 'immunizations')!.showInPad).toBe(false);
  });
});
