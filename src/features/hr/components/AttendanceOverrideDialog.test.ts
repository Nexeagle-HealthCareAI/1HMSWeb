import { describe, expect, it } from 'vitest';
import { localDateTime } from './AttendanceOverrideDialog';

describe('attendance correction times', () => {
  it('keeps the wall-clock time the readers use, with no time zone', () => {
    expect(localDateTime('2026-11-30T00:00:00', '08:55')).toBe('2026-11-30T08:55:00');
    expect(localDateTime('2026-11-30', '17:35', '08:55')).toBe('2026-11-30T17:35:00');
  });

  it('puts a time out earlier than the time in on the next morning', () => {
    expect(localDateTime('2026-11-30', '08:00', '20:00')).toBe('2026-12-01T08:00:00');
    expect(localDateTime('2026-12-31', '07:30', '21:00')).toBe('2027-01-01T07:30:00');
  });
});
