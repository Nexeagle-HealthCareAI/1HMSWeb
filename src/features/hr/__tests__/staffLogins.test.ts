import { describe, expect, it } from 'vitest';
import { monthSummary } from '../components/MonthCalendar';
import type { HrAccessPerson } from '../selfServiceApi';
import { indianMobile, loginsWithoutRecord, splitName } from '../staffLogins';

const login = (name: string, mobile: string, staffDesignation: string | null = null): HrAccessPerson =>
  ({ userId: name, name, mobile, roles: [], isHead: false, isManager: false, keys: [], keysFromRoles: [], staffDesignation });

describe('logins and staff records', () => {
  it('lists only logins that no staff record belongs to', () => {
    const people = [login('Linked', '9000000001', 'Nurse'), login('Same mobile', '9000000002'), login('Missing', '9000000003')];
    expect(loginsWithoutRecord(people, [{ contactNumber: '+91-9000000002' }]).map(p => p.name)).toEqual(['Missing']);
  });

  it('takes a mobile in the usual shapes and refuses a mistyped one', () => {
    expect(['+91 78568 55904', '07856855904', '7856855904'].map(indianMobile)).toEqual(Array(3).fill('7856855904'));
    expect(['96611531846', '12345', '1234567890', undefined].map(indianMobile)).toEqual(['', '', '', '']);
  });

  it('splits a name for the form', () => {
    expect(splitName('Dr Anwar Kabir')).toEqual({ firstName: 'Dr Anwar', lastName: 'Kabir' });
    expect(splitName('Mamta')).toEqual({ firstName: 'Mamta', lastName: '' });
  });

  it('sums up the month in words', () => {
    const days = ['PRESENT', 'PRESENT', 'MISSED_PUNCH', 'WEEKLY_OFF', 'NONE'].map((status, i) => ({ date: `2026-12-0${i + 1}`, status }));
    expect(monthSummary(days)).toBe('2 present, 1 without a punch out');
    expect(monthSummary([])).toBe('Nothing recorded this month yet.');
  });
});
