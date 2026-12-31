import { describe, expect, it } from 'vitest';
import { countDays, lines, needsWarning, type PayrollCheck } from '../payrollCheck';

const clean: PayrollCheck = { year: 2026, month: 12, monthOver: true, outOfDate: false, noPunchOut: [], unpaid: [], notRecorded: [] };
const person = (dates: string[], more = {}) => ({ employeeId: '1', name: 'A', dates, leaveWaiting: false, ...more });

describe('payroll check', () => {
  it('stays quiet only when everything is settled', () => {
    expect(needsWarning(clean)).toBe(false);
    expect(needsWarning({ ...clean, monthOver: false })).toBe(true);
    expect(needsWarning({ ...clean, outOfDate: true })).toBe(true);
    expect(needsWarning({ ...clean, noPunchOut: [{ employeeId: '1', name: 'A', date: '2026-12-30' }] })).toBe(true);
    expect(needsWarning({ ...clean, notRecorded: [person(['2026-12-01'])] })).toBe(true);
  });

  it('names one or two days and counts more', () => {
    expect(lines.unpaid(person(['2026-12-26', '2026-12-29']))).toBe('Sat 26 Dec, Tue 29 Dec');
    expect(lines.unpaid(person(['2026-12-26', '2026-12-29', '2026-12-30'], { leaveWaiting: true }))).toBe('3 days, leave not decided');
    expect(countDays([person(['a', 'b']), person(['c'])])).toBe(3);
  });

  it('says from when attendance is missing', () => {
    expect(lines.notRecorded(person(['2026-12-01'], { firstPunch: '2026-12-02' }), clean)).toBe('Nothing before 2 Dec, 1 day unpaid');
    expect(lines.notRecorded(person(['2026-12-01', '2026-12-02']), clean)).toBe('Nothing all month, 2 days unpaid');
    expect(lines.notRecorded(person(['2026-12-01'], { firstPunch: '2027-01-02' }), clean)).toContain('all month');
  });

  it('shows the punch in when the out is missing', () => {
    expect(lines.noPunchOut({ employeeId: '1', name: 'A', date: '2026-12-30', punchIn: '2026-12-30T08:04:00' })).toBe('Wed 30 Dec, in 8:04 AM');
  });
});
