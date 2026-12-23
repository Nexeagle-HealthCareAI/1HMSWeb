import { describe, it, expect } from 'vitest';
import { admissionSummary } from './admissionAdvice';

describe('admissionSummary (D56)', () => {
  it('joins procedure, plan, package and a planned date', () => {
    expect(admissionSummary({ procedureName: 'Hernia repair', otPlanName: 'Hernia plan', packageTypeName: 'Day care', probableAdmissionDate: '2026-12-24T00:00:00', caseType: 'PLANNED' }))
      .toBe('Hernia repair, Hernia plan, Day care, planned 24 Dec');
  });
  it('drops a plan name that repeats the procedure', () => {
    expect(admissionSummary({ procedureName: 'Knee arthroscopy', otPlanName: 'Knee arthroscopy', caseType: 'PLANNED' })).toBe('Knee arthroscopy, Planned');
  });
  it('says emergency with the date, or the case type when there is no date', () => {
    expect(admissionSummary({ procedureName: 'Appendectomy', probableAdmissionDate: '2026-12-21', caseType: 'EMERGENCY' })).toBe('Appendectomy, emergency, 21 Dec');
    expect(admissionSummary({ procedureName: 'Appendectomy', caseType: 'URGENT' })).toBe('Appendectomy, Urgent');
  });
});
