import { format, parseISO } from 'date-fns';
import type { AttendanceDayRow, DayState } from './attendanceApi';

/** "14:05:00" or an ISO wall-clock time to "2:05 PM". */
export const clock = (v?: string | null) => {
  if (!v) return '';
  const d = v.includes('T') ? new Date(v) : new Date(`2000-01-01T${v}`);
  return Number.isNaN(d.getTime()) ? '' : format(d, 'h:mm a');
};

/** Times on the hour lose their minutes: "8 AM to 4 PM". */
export const shortClock = (v?: string | null) => clock(v).replace(':00 ', ' ');

export const hours = (minutes?: number | null) => {
  if (minutes === null || minutes === undefined) return '';
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} m`;
};

export const longDay = (iso: string) => format(parseISO(iso.slice(0, 10)), 'EEE d MMM');

const LEAVE: Record<string, string> = { CASUAL: 'Casual leave', SICK: 'Sick leave', EARNED: 'Earned leave', COMP_OFF: 'Comp-off', CME: 'CME leave', MATERNITY: 'Maternity leave' };

export type Tone = 'good' | 'bad' | 'due' | 'info' | 'quiet';

/** What the status chip says, its colour, and the line under it. */
export function dayWords(r: AttendanceDayRow, isToday: boolean): { text: string; tone: Tone; note: string } {
  const late = r.minutesLate ? `${hours(r.minutesLate)} late` : '';
  const early = r.minutesEarly ? `${hours(r.minutesEarly)} early` : '';
  const note = [late, early].filter(Boolean).join(', ');
  const unlinked = r.hasReaderId ? '' : 'No reader ID linked';
  switch (r.state) {
    case 'IN': return { text: 'In now', tone: 'good', note };
    case 'LEFT': return { text: isToday ? 'Left' : 'Present', tone: isToday ? 'quiet' : 'good', note };
    case 'PRESENT': return { text: 'Present', tone: 'good', note: r.punchIn ? note : 'Entered by HR' };
    case 'NO_PUNCH_OUT': return { text: 'No punch out', tone: 'due', note };
    case 'NOT_IN': return { text: 'Not in', tone: 'bad', note: unlinked };
    case 'NO_PUNCH': return { text: isToday ? 'No punch yet' : 'No punch', tone: 'quiet', note: unlinked };
    case 'STARTS_LATER': return { text: `Starts ${shortClock(r.shiftStart)}`, tone: 'quiet', note: '' };
    case 'ON_CALL': return { text: 'On call', tone: 'info', note: '' };
    case 'LEAVE': return { text: LEAVE[r.leaveType ?? ''] ?? 'On leave', tone: 'info', note: '' };
    case 'OFF': return { text: 'Off', tone: 'quiet', note: '' };
    case 'HOLIDAY': return { text: 'Holiday', tone: 'info', note: '' };
    case 'ABSENT': return { text: 'Absent', tone: 'bad', note: '' };
    default: return { text: '', tone: 'quiet', note: '' };
  }
}

export type DayFilter = 'all' | 'in' | 'none' | 'noout' | 'late' | 'left' | 'absent' | 'leave' | 'later';

const GROUP: Record<DayState, DayFilter> = {
  IN: 'in', LEFT: 'left', PRESENT: 'left', NO_PUNCH_OUT: 'noout', NO_PUNCH: 'none', NOT_IN: 'none',
  STARTS_LATER: 'later', ON_CALL: 'later', LEAVE: 'leave', OFF: 'leave', HOLIDAY: 'leave', ABSENT: 'absent',
};

export const inFilter = (r: AttendanceDayRow, f: DayFilter) =>
  f === 'all' || (f === 'late' ? !!r.minutesLate : GROUP[r.state] === f);

/** The filter buttons for a day, with counts. Groups with nobody in them are left out. */
export function dayFilters(rows: AttendanceDayRow[], isToday: boolean) {
  const labels: [DayFilter, string][] = [
    ['all', 'Everyone'], ['in', 'In now'], ['none', isToday ? 'No punch yet' : 'No punch'], ['noout', 'No punch out'], ['late', 'Late'],
    ['left', isToday ? 'Left' : 'Present'], ['absent', 'Absent'], ['leave', 'Leave or off'], ['later', isToday ? 'Later or on call' : 'On call'],
  ];
  return labels
    .map(([id, label]) => ({ id, label, count: rows.filter(r => inFilter(r, id)).length }))
    .filter(o => o.id === 'all' || o.count > 0 || (o.id === 'in' && isToday));
}
