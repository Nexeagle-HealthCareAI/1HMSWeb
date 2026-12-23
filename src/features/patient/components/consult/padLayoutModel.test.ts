import { describe, it, expect } from 'vitest';
import { mergeFieldsWithDefaults } from '@/features/prescription/services/prescriptionFieldLayoutApi';
import {
  PAD_ROWS, addCustomField, applyState, checkName, deleteCustomField, hasContentByKey, isKept,
  keptKeys, keptPrintKeys, optionsFor, renameCustomField, resetLayout, rowState, toState,
} from './padLayoutModel';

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

  it('content wins: a hidden optional row with content is kept; core, locked and empty are not', () => {
    const hide = (k: string, fs: ReturnType<typeof mergeFieldsWithDefaults>) => applyState(fs, row(k), 'hidden');
    let fields = hide('investigations', mergeFieldsWithDefaults([]));
    const content = hasContentByKey({ orders: { investigations: ['CBC'] } });
    expect(isKept(row('investigations'), fields, content)).toBe(true);
    expect(keptKeys(fields, content).has('investigations')).toBe(true);
    expect(keptPrintKeys(fields, content)).toEqual(['investigations']);
    expect(isKept(row('investigations'), fields, new Set())).toBe(false);
    expect(isKept(row('investigations'), fields, content, { investigations: { state: 'print', reason: 'x' } })).toBe(false);
    fields = hide('privateNotes', fields);
    const notes = hasContentByKey({ privateNotes: [{ content: 'x' }] });
    expect(keptKeys(fields, notes).has('privateNotes')).toBe(true);
    expect(keptPrintKeys(fields, notes)).toEqual([]); // private notes never print
  });

  it('detects content for text, lists, follow-up and custom fields', () => {
    const c = hasContentByKey({ chiefComplaint: ' fever ', diagnosis: '  ', followUp: { reason: 'review' } }, { cf_a: 'x', cf_b: ' ' });
    expect([...c].sort()).toEqual(['cf_a', 'chiefComplaint', 'followUp']);
  });

  it('adds, renames and deletes custom fields with name checks', () => {
    const base = mergeFieldsWithDefaults([]);
    expect(addCustomField(base, '  ')).toBe(base);
    expect(checkName(base, 'diagnosis')).toBe('used');
    expect(checkName(base, 'History')).toBe('used');
    const a = addCustomField(base, 'Dietary advice', 'cf_1');
    const added = a.find(f => f.key === 'cf_1')!;
    expect(added).toMatchObject({ label: 'Dietary advice', builtIn: false, showInPad: true, showInPrint: true });
    expect(added.order).toBeGreaterThan(Math.max(...base.map(f => f.order)));
    expect(addCustomField(a, 'dietary ADVICE', 'cf_2')).toBe(a);
    const r = renameCustomField(a, 'cf_1', 'Diet');
    expect(r.find(f => f.key === 'cf_1')!.label).toBe('Diet');
    expect(renameCustomField(a, 'cf_1', 'Medicines')).toBe(a);
    expect(renameCustomField(a, 'diagnosis', 'Dx')).toBe(a); // standard names are fixed
    expect(deleteCustomField(a, 'cf_1').some(f => f.key === 'cf_1')).toBe(false);
    expect(deleteCustomField(a, 'diagnosis')).toBe(a);
  });

  it('reset restores built-in defaults and keeps custom fields', () => {
    let f = addCustomField(mergeFieldsWithDefaults([]), 'Diet', 'cf_1');
    f = applyState(f, row('examination'), 'print');
    f = applyState(f, row('diagnosis'), 'pad');
    const back = resetLayout(f);
    expect(rowState(row('diagnosis'), back)).toBe('print');
    expect(rowState(row('examination'), back)).toBe('print');
    expect(back.some(x => x.key === 'cf_1')).toBe(true);
  });
});
