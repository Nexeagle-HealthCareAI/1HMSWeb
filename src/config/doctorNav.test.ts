import { describe, it, expect } from 'vitest';
import { DOCTOR_NAV_IDS, isDoctorOnlyRole, isNavIdAllowedForRoles } from './boardAccess';

describe('doctor navigation allow-list', () => {
  it('limits a pure Doctor to the doctor modules', () => {
    for (const id of DOCTOR_NAV_IDS) expect(isNavIdAllowedForRoles(id, ['Doctor'])).toBe(true);
    for (const id of ['patients', 'billing', 'claims', 'pathology', 'pharmacy-retail', 'inventory', 'nursing-station', 'my-hr']) {
      expect(isNavIdAllowedForRoles(id, ['Doctor'])).toBe(false);
    }
  });
  it('leaves AdminDoctor, Admin and other roles unchanged', () => {
    expect(isDoctorOnlyRole(['AdminDoctor'])).toBe(false);
    expect(isDoctorOnlyRole(['Doctor', 'Admin'])).toBe(false);
    expect(isNavIdAllowedForRoles('billing', ['AdminDoctor'])).toBe(true);
    expect(isNavIdAllowedForRoles('billing', ['Receptionist'])).toBe(true);
  });
});
