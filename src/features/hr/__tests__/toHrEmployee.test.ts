import { describe, it, expect } from 'vitest';
import { toHrEmployee } from '../hrApi';

describe('toHrEmployee', () => {
  it('maps the API staff row to the shape the screens read', () => {
    const e = toHrEmployee({
      hrEmployeeId: '1ffac80c-9125-48a8-b452-e981a9b09f86', employeeCode: 'EMP-2026-0001',
      firstName: 'Test', lastName: 'Nurse', gender: 'FEMALE', dateOfBirth: '1994-05-12',
      dateOfJoining: '2026-11-01', status: 'ACTIVE', payrollTrack: 'TRACK_A_SALARIED',
      panNumber: '••••••234Q', hasSalaryStructure: true, monthlyGross: 33000, nextLicenceExpiry: '2027-01-15',
    });
    expect(e.id).toBe('1ffac80c-9125-48a8-b452-e981a9b09f86');
    expect(e.dob).toBe('1994-05-12');
    expect(e.gender).toBe('Female');
    expect(e.monthlyGross).toBe(33000);
    expect(e.credentials).toBeUndefined();
  });

  it('carries the detail records and ties them to the staff member', () => {
    const e = toHrEmployee({
      hrEmployeeId: 'abc', firstName: 'A', lastName: 'B', sensitiveShown: true,
      salaryStructure: { id: 's1', effectiveFrom: '2026-12-01', monthlyGrossCtc: 33000, basicSalary: 22000, taxRegime: 'NEW' },
      credentials: [{ id: 'c1', councilName: 'X', licenseValidUntil: '2027-01-15', isVerified: true }],
      vaccinationRecords: [{ id: 'v1', vaccineName: 'Hepatitis B', doseNumber: 3, administeredOn: '2026-10-10' }],
      needleStickLogs: [{ id: 'n1', incidentDateTime: '2026-11-20T10:30:00', pepStarted: true, pepStartDate: '2026-11-20T00:00:00', reportedBy: 'Ward', sourcePatientStatus: 'UNKNOWN' }],
    });
    expect(e.salaryStructure?.employeeId).toBe('abc');
    expect(e.hasSalaryStructure).toBe(true);
    expect(e.credentials?.[0].employeeId).toBe('abc');
    expect(e.vaccinationRecords?.[0].vaccineName).toBe('Hepatitis B');
    expect(e.needleStickLogs?.[0].incidentDate).toBe('2026-11-20T10:30:00');
    expect(e.sensitiveShown).toBe(true);
  });

  it('carries the photo link and the documents, and treats a missing date of birth as empty', () => {
    const e = toHrEmployee({
      hrEmployeeId: 'abc', firstName: 'Md Fahim', lastName: 'Reza', dateOfBirth: null,
      photoUrl: 'https://files.test/hrphotos/abc', documentsShown: true,
      documents: [{ id: 'd1', documentType: 'AADHAAR', fileName: 'aadhaar.pdf', sizeBytes: 2048, uploadedAt: '2026-12-05T10:00:00' }],
    });
    expect(e.dob).toBe('');
    expect(e.photoUrl).toBe('https://files.test/hrphotos/abc');
    expect(e.documentsShown).toBe(true);
    expect(e.documents?.[0]).toMatchObject({ id: 'd1', documentType: 'AADHAAR', fileName: 'aadhaar.pdf' });
  });
});
