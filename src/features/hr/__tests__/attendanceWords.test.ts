import { describe, expect, it } from 'vitest';
import { clock, dayFilters, dayWords, hours, inFilter, shortClock } from '../attendanceWords';
import type { AttendanceDayRow } from '../attendanceApi';

const row = (r: Partial<AttendanceDayRow>): AttendanceDayRow => ({
  employeeId: '1', name: 'A', employeeCode: 'E', designation: 'Nurse', state: 'IN', hasReaderId: true, correctedByHr: false, ...r,
});

describe('attendance words', () => {
  it('shows times the way staff read them', () => {
    expect(clock('2026-12-31T14:05:00')).toBe('2:05 PM');
    expect(shortClock('08:00:00')).toBe('8 AM');
    expect(shortClock('08:30:00')).toBe('8:30 AM');
    expect([hours(16), hours(60), hours(314), hours(null)]).toEqual(['16 min', '1 h', '5 h 14 m', '']);
  });

  it('says late and left early under the status', () => {
    expect(dayWords(row({ minutesLate: 31 }), true)).toEqual({ text: 'In now', tone: 'good', note: '31 min late' });
    expect(dayWords(row({ state: 'LEFT', minutesEarly: 178 }), true).note).toBe('2 h 58 m early');
  });

  it('explains an empty day when no reader ID is linked', () => {
    expect(dayWords(row({ state: 'NO_PUNCH', hasReaderId: false }), true)).toEqual({ text: 'No punch yet', tone: 'quiet', note: 'No reader ID linked' });
    expect(dayWords(row({ state: 'NO_PUNCH' }), false).text).toBe('No punch');
  });

  it('counts someone late under In now and under Late, and hides empty groups', () => {
    const rows = [row({ minutesLate: 20 }), row({ state: 'OFF' }), row({ state: 'NOT_IN' })];
    expect(dayFilters(rows, true).map(f => [f.id, f.count])).toEqual([['all', 3], ['in', 1], ['none', 1], ['late', 1], ['leave', 1]]);
    expect(rows.filter(r => inFilter(r, 'late'))).toHaveLength(1);
  });
});
