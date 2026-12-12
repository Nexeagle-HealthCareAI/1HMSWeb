import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/axiosClient', () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }));
vi.mock('@/app/api', () => ({ API_ENDPOINTS: { PATIENTS: { GET_PROFILE_DETAILS: () => '/get', UPDATE_PROFILE_DETAILS: () => '/put' } } }));

import { apiClient } from '@/services/axiosClient';
import { ageInYears, patientProfileApi } from './patientProfileApi';

describe('patient profile age', () => {
  it('works out whole years from the age and unit the server sends', () => {
    expect(ageInYears({ age: 30, ageUnit: 'Y' })).toBe(30);
    expect(ageInYears({ age: 30 })).toBe(30);
    expect(ageInYears({ age: 18, ageUnit: 'M' })).toBe(1);
    expect(ageInYears({ age: 6, ageUnit: 'M' })).toBe(0);
    expect(ageInYears({ age: 10, ageUnit: 'D' })).toBe(0);
    expect(ageInYears({})).toBe(0);
  });

  it('fills ageYears when loading a profile (the Age box was blank before)', async () => {
    (apiClient.get as any).mockResolvedValue({ patientId: 'P1', age: 30, ageUnit: 'Y' });
    const p = await patientProfileApi.getPatientProfile('h', 'P1');
    expect(p.ageYears).toBe(30);
  });

  it('sends age and ageUnit, never ageYears, when saving', async () => {
    (apiClient.put as any).mockResolvedValue({ success: true, message: 'ok' });
    await patientProfileApi.updatePatientProfile('h', 'P1', { ageYears: 40, age: 40, ageUnit: 'Y', fullName: 'A' } as any);
    const body = (apiClient.put as any).mock.calls.at(-1)[1];
    expect(body.age).toBe(40);
    expect(body.ageUnit).toBe('Y');
    expect('ageYears' in body).toBe(false);
  });
});
