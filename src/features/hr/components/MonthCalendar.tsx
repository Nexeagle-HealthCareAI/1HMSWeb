import React from 'react';
import { format, parseISO } from 'date-fns';
import { clock, hours, longDay, shortClock } from '../attendanceWords';
import type { MyAttendanceDay } from '../selfServiceApi';

const GREEN = 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800';
const AMBER = 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800';
const RED = 'bg-red-50 text-red-900 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800';
const BLUE = 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800';
const GREY = 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800/60 dark:text-gray-400 dark:border-gray-700';

/** Never colour alone: every day also carries its word, a shorter one where a phone's cell is too narrow. */
const DAY_STYLE: Record<string, { label: string; phone?: string; long: string; cls: string }> = {
  PRESENT: { label: 'Present', phone: 'In', long: 'Present', cls: GREEN },
  LATE: { label: 'Late', long: 'Late', cls: AMBER },
  HALF_DAY: { label: 'Half day', phone: 'Half', long: 'Half day', cls: AMBER },
  MISSED_PUNCH: { label: 'No out', long: 'No punch out', cls: AMBER },
  NO_PUNCH: { label: 'No punch', long: 'No punch, no leave', cls: RED },
  ABSENT: { label: 'Absent', long: 'Absent', cls: RED },
  ON_LEAVE: { label: 'Leave', long: 'On leave', cls: BLUE },
  WEEKLY_OFF: { label: 'Off', long: 'Day off', cls: GREY },
  HOLIDAY: { label: 'Holiday', phone: 'Hol.', long: 'Holiday', cls: BLUE },
  NONE: { label: '', long: 'Nothing recorded', cls: 'bg-white text-gray-600 border-gray-200 dark:bg-gray-900 dark:text-gray-400 dark:border-gray-800' },
};
const styleOf = (status: string) => DAY_STYLE[status] ?? DAY_STYLE.NONE;

const COUNTED: [string, string][] = [
  ['PRESENT', 'present'], ['LATE', 'late'], ['HALF_DAY', 'half day'], ['ON_LEAVE', 'on leave'],
  ['MISSED_PUNCH', 'without a punch out'], ['NO_PUNCH', 'without any punch'], ['ABSENT', 'absent'],
];

/** "18 present, 2 late, 1 without a punch out" */
export function monthSummary(days: MyAttendanceDay[]) {
  return COUNTED
    .map(([status, word]) => ({ n: days.filter(d => d.status === status).length, word }))
    .filter(c => c.n > 0).map(c => `${c.n} ${c.word}`).join(', ') || 'Nothing recorded this month yet.';
}

/** A month of attendance, weeks from Monday. Pressing a day opens it. */
export const MonthCalendar: React.FC<{ days: MyAttendanceDay[]; selected?: string; onSelect: (date: string) => void }> = ({ days, selected, onSelect }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const leading = days.length ? (parseISO(days[0].date).getDay() + 6) % 7 : 0;
  return (
    <div>
      <div aria-hidden="true" className="mb-1.5 grid grid-cols-7 gap-0.5 text-center text-xs font-semibold text-gray-600 dark:text-gray-400 sm:gap-1">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {Array.from({ length: leading }).map((_, i) => <div key={`b${i}`} />)}
        {days.map(d => {
          const s = styleOf(d.status);
          return (
            <button
              key={d.date}
              type="button"
              aria-pressed={selected === d.date}
              aria-label={`${longDay(d.date)}, ${s.long}${d.punchIn ? `, in ${clock(d.punchIn)}` : ''}${d.punchOut ? `, out ${clock(d.punchOut)}` : ''}`}
              onClick={() => onSelect(d.date)}
              className={`flex min-h-[60px] min-w-0 flex-col items-start rounded-md border p-0.5 text-left sm:min-h-[76px] sm:p-1 ${s.cls} ${selected === d.date ? 'ring-2 ring-[#0f5fb8]' : ''}`}
            >
              <span className={`text-sm font-semibold tabular-nums ${d.date === today ? 'rounded bg-[#0f5fb8] px-1 text-white' : ''}`}>{parseISO(d.date).getDate()}</span>
              <span className="text-[11px] leading-tight tracking-tight sm:hidden">{s.phone ?? s.label}</span>
              <span className="hidden text-xs leading-tight sm:block">{s.label}</span>
              {d.punchIn && <span className="hidden whitespace-nowrap text-xs leading-tight tracking-tight tabular-nums sm:block">{clock(d.punchIn)}</span>}
              {d.punchOut && <span className="hidden whitespace-nowrap text-xs leading-tight tracking-tight tabular-nums sm:block">{clock(d.punchOut)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const Line: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-1.5">
    <dt className="text-gray-600 dark:text-gray-400">{label}</dt>
    <dd className="text-right font-medium tabular-nums text-gray-900 dark:text-white">{children}</dd>
  </div>
);

/** What is known about one day, down to each time the reader saw the person. */
export const DayDetail: React.FC<{ day: MyAttendanceDay; children?: React.ReactNode }> = ({ day, children }) => {
  const s = styleOf(day.status);
  const worked = day.punchIn && day.punchOut ? Math.round((new Date(day.punchOut).getTime() - new Date(day.punchIn).getTime()) / 60000) : null;
  const nextDay = !!day.punchOut && day.punchOut.slice(0, 10) !== day.date.slice(0, 10);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">{longDay(day.date)}</h3>
        <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${s.cls}`}>{s.long}</span>
      </div>
      <dl className="divide-y divide-gray-100 dark:divide-gray-800">
        {day.shiftStart && <Line label="Shift">{shortClock(day.shiftStart)} to {shortClock(day.shiftEnd)}</Line>}
        {day.punchIn && <Line label="In">{clock(day.punchIn)}</Line>}
        {day.punchIn && <Line label="Out">{day.punchOut ? `${clock(day.punchOut)}${nextDay ? ', next day' : ''}` : 'Not recorded'}</Line>}
        {worked !== null && worked >= 0 && <Line label="Hours">{hours(worked)}</Line>}
        {!!day.punches?.length && <Line label="Reader punches">{day.punches.map(clock).join(', ')}</Line>}
      </dl>
      {day.correctedByHr && day.punchIn && <p className="text-gray-600 dark:text-gray-400">Corrected by HR.</p>}
      {day.leaveWaiting && <p className="text-amber-800 dark:text-amber-300">Leave asked for, waiting for a decision.</p>}
      {children}
    </div>
  );
};
