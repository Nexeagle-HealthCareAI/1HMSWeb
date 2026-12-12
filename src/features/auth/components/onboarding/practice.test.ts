import { describe, it, expect } from 'vitest';
import { cleanName, emptyPractice, getMissingPractice, normalizePractice, suggestName, toPracticePayload, type PracticeDetails } from './practice';
import { filterOptions } from './Typeahead';

const DEPARTMENTS = [
  { id: 'd1', name: 'Dermatology', specialities: [{ id: 's1', name: 'Dermatologist' }] },
  { id: 'd2', name: 'Unlisted', specialities: [] },
];
const full = (over: Partial<PracticeDetails> = {}): PracticeDetails => ({
  departmentId: 'd1', departmentName: '', specialities: [{ id: 's1', name: 'Dermatologist' }], departmentKept: '', degree: 'MBBS', fee: '500', ...over,
});

describe('what is still missing from the practice details', () => {
  it('asks in order: department, speciality, degree, fee', () => {
    expect(getMissingPractice(emptyPractice(), DEPARTMENTS)).toBe('department');
    expect(getMissingPractice(full({ specialities: [] }), DEPARTMENTS)).toBe('speciality');
    expect(getMissingPractice(full({ degree: ' ' }), DEPARTMENTS)).toBe('degree');
    expect(getMissingPractice(full({ fee: '0' }), DEPARTMENTS)).toBe('fee');
    expect(getMissingPractice(full(), DEPARTMENTS)).toBeNull();
  });

  it('accepts a typed department with a typed speciality, and needs at least one speciality', () => {
    const own = full({ departmentId: '', departmentName: ' Ayurveda ', specialities: [{ id: null, name: 'Panchakarma' }] });
    expect(getMissingPractice(own, DEPARTMENTS)).toBeNull();
    expect(getMissingPractice({ ...own, specialities: [] }, DEPARTMENTS)).toBe('speciality');
    expect(getMissingPractice({ ...own, departmentName: 'A' }, DEPARTMENTS)).toBe('department');
  });

  it('does not accept a typed department that is close to a listed one, until it is chosen or changed', () => {
    const typed = (name: string) => full({ departmentId: '', departmentName: name, specialities: [{ id: null, name: 'Panchakarma' }] });
    expect(getMissingPractice(typed('Cardiolgy'), [{ id: 'c', name: 'Cardiology', specialities: [] }])).toBe('department');
    expect(getMissingPractice(typed('Ayurveda'), [{ id: 'c', name: 'Cardiology', specialities: [] }])).toBeNull();
    expect(getMissingPractice(typed('Cardiolgy'), undefined)).toBeNull();
    // "No, keep mine" for that exact text lets it through; any change to the text asks again.
    expect(getMissingPractice({ ...typed('Cardiolgy'), departmentKept: 'cardiolgy' }, [{ id: 'c', name: 'Cardiology', specialities: [] }])).toBeNull();
    expect(getMissingPractice({ ...typed('Cardiolgyy'), departmentKept: 'cardiolgy' }, [{ id: 'c', name: 'Cardiology', specialities: [] }])).toBe('department');
  });

  it('does not trust a department id that is no longer in the list', () => {
    expect(getMissingPractice(full({ departmentId: 'gone' }), DEPARTMENTS)).toBe('department');
    expect(getMissingPractice(full({ departmentId: 'gone' }), undefined)).toBeNull();
  });
});

describe('what is sent for the practice details', () => {
  it('sends ids for standard choices and names for typed ones', () => {
    expect(toPracticePayload(full({ specialities: [{ id: 's1', name: 'Dermatologist' }, { id: null, name: 'Hair transplant' }] }))).toEqual({
      departmentId: 'd1', departmentName: undefined, specializationIds: ['s1'], customSpecialities: ['Hair transplant'], degree: 'MBBS', consultationFee: 500,
    });
    expect(toPracticePayload(full({ departmentId: '', departmentName: '  Ayurveda  ', specialities: [{ id: null, name: 'Panchakarma' }] }))).toMatchObject({
      departmentId: undefined, departmentName: 'Ayurveda', specializationIds: undefined, customSpecialities: ['Panchakarma'],
    });
  });
});

describe('practice details kept in the tab', () => {
  it('reads a draft saved before several specialities existed, dropping what no longer fits', () => {
    expect(normalizePractice({ departmentId: 'd1', specialityId: 's1', degree: 'MBBS', fee: '500' })).toEqual({
      departmentId: 'd1', departmentName: '', specialities: [], departmentKept: '', degree: 'MBBS', fee: '500',
    });
    expect(normalizePractice(undefined)).toEqual(emptyPractice());
    expect(normalizePractice({ specialities: [{ id: 's1', name: 'X' }, { nope: true }, null] }).specialities).toEqual([{ id: 's1', name: 'X' }]);
  });

  it('cleans spaces in a typed name', () => {
    expect(cleanName('  Kerala    massage ')).toBe('Kerala massage');
  });
});

describe('"Did you mean ...?" for a typed name', () => {
  const names = ['Cardiology', 'Critical Care', 'Dermatology', 'Pediatrics', 'ENT', 'Obstetrics'];
  it('finds a listed name behind a spelling slip or a half-typed name', () => {
    expect(suggestName('Cardiolgy', names)).toBe('Cardiology');
    expect(suggestName('dermatolgy', names)).toBe('Dermatology');
    expect(suggestName('Pediatrcs', names)).toBe('Pediatrics');
    expect(suggestName('cardio', names)).toBe('Cardiology');
    expect(suggestName('  Crtical   Care ', names)).toBe('Critical Care');
  });
  it('leaves a name that is not close to anything as the person\'s own', () => {
    expect(suggestName('Ayurveda', names)).toBeNull();
    expect(suggestName('Panchakarma', names)).toBeNull();
    expect(suggestName('Homeopathy', names)).toBeNull();
  });
  it('says nothing for an exact match (it is simply used) or for text that is too short to judge', () => {
    expect(suggestName('CARDIOLOGY', names)).toBeNull();
    expect(suggestName('ent', names)).toBeNull();
    expect(suggestName('ab', names)).toBeNull();
  });
});

describe('searching a list', () => {
  const options = ['Critical Care', 'Cardiology', 'Dermatology', 'Pediatrics'].map(label => ({ value: label, label }));
  it('shows names that start with the text first, then names that contain it', () => {
    expect(filterOptions(options, 'car').map(o => o.label)).toEqual(['Cardiology', 'Critical Care']);
    expect(filterOptions(options, 'derma').map(o => o.label)).toEqual(['Dermatology']);
    expect(filterOptions(options, 'ics').map(o => o.label)).toEqual(['Pediatrics']);
  });
  it('ignores capitals and extra spaces, and shows everything for an empty search', () => {
    expect(filterOptions(options, '  CARD ').map(o => o.label)).toEqual(['Cardiology']);
    expect(filterOptions(options, '')).toHaveLength(4);
  });
});
