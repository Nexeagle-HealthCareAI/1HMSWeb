import { describe, expect, it } from 'vitest';
import { abhaLooksLikePatient } from './abhaMatch';

describe('abhaLooksLikePatient', () => {
  it('accepts the same person with a short or full form of the name', () => {
    expect(abhaLooksLikePatient({ fullName: 'Mohammad Arif Khan', gender: 'M' }, { name: 'Md Arif', gender: 'Male' })).toBe(true);
  });
  it('accepts an ABHA with no name or gender to compare', () => {
    expect(abhaLooksLikePatient({ abhaNumber: '91-1' }, { name: 'Ravi', gender: 'Male' })).toBe(true);
  });
  it('refuses another gender', () => {
    expect(abhaLooksLikePatient({ fullName: 'Ravi Kumar', gender: 'F' }, { name: 'Ravi Kumar', gender: 'Male' })).toBe(false);
  });
  it('refuses a name with nothing in common', () => {
    expect(abhaLooksLikePatient({ fullName: 'Sunita Devi', gender: 'F' }, { name: 'Riya Sharma', gender: 'Female' })).toBe(false);
  });
});
