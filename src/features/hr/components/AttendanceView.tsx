import React, { useState } from 'react';
import { addDays, addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAttendanceDay, useAttendanceToFix, type AttendanceDayRow, type AttendanceToFixItem } from '../attendanceApi';
import { clock, dayFilters, dayWords, hours, inFilter, longDay, shortClock, type DayFilter, type Tone } from '../attendanceWords';
import { useSetAttendanceOverride, useUnmappedDeviceUsers } from '../hrApi';
import type { AttendanceOverrideStatus } from '../types';
import { AttendanceOverrideDialog, type CorrectionTarget } from './AttendanceOverrideDialog';
import { EnterLeaveDialog } from './EnterLeaveDialog';
import { Box, Button, Empty, Filters, PageHead, SearchBox } from './HrUi';
import { WeeklyOffsDialog } from './WeeklyOffs';

interface Props {
  hospitalId: string;
  /** May correct punches. */
  canFix: boolean;
  /** May enter leave for staff. */
  canLeave: boolean;
  /** May change staff records, so also weekly offs. */
  canStaff: boolean;
  /** Opens Readers; missing when this person has no access to it. */
  onOpenReaders?: () => void;
  /** Opens one person's leave and attendance for a month ("2026-12"). */
  onOpenPerson: (employeeId: string, month: string) => void;
}

const TONE: Record<Tone, string> = {
  good: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  bad: 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300',
  due: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  info: 'bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200',
  quiet: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

const Stepper: React.FC<{ back: string; next: string; onBack: () => void; onNext: () => void; nextOff: boolean; children: React.ReactNode }> = ({ back, next, onBack, onNext, nextOff, children }) => (
  <>
    <Button aria-label={back} onClick={onBack} className="h-11 w-11 !px-0 flex items-center justify-center"><ChevronLeft className="h-5 w-5" /></Button>
    {children}
    <Button aria-label={next} onClick={onNext} disabled={nextOff} className="h-11 w-11 !px-0 flex items-center justify-center"><ChevronRight className="h-5 w-5" /></Button>
  </>
);

const PICK = 'h-11 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium dark:border-gray-700 dark:bg-gray-900';

export const AttendanceView: React.FC<Props> = props => {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'fix' ? 'fix' : 'day';
  const [offs, setOffs] = useState(false);
  const now = new Date();
  const { data: open } = useAttendanceToFix(props.hospitalId, now.getFullYear(), now.getMonth() + 1);

  const tab = (id: 'day' | 'fix', label: string) => (
    <button
      type="button"
      aria-current={view === id ? 'page' : undefined}
      onClick={() => setParams(id === 'fix' ? { tab: 'attendance', view: 'fix' } : { tab: 'attendance' })}
      className={`h-11 border-b-2 px-1 text-sm ${view === id
        ? 'border-[#0f5fb8] font-semibold text-gray-900 dark:text-white'
        : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      <PageHead
        title="Attendance"
        objective={view === 'fix' ? 'Settle these days before payroll.' : 'See who is in, who is missing and when each person punched.'}
        actions={props.canStaff ? <Button className="h-11" onClick={() => setOffs(true)}>Weekly offs</Button> : undefined}
      />
      <nav aria-label="Attendance views" className="flex gap-6 border-b border-gray-200 dark:border-gray-800">
        {tab('day', 'Day')}
        {tab('fix', open?.items.length ? `To fix (${open.items.length})` : 'To fix')}
      </nav>
      {view === 'fix' ? <ToFix {...props} /> : <Day {...props} />}
      {offs && <WeeklyOffsDialog hospitalId={props.hospitalId} onClose={() => setOffs(false)} />}
    </div>
  );
};

// ─── Day ─────────────────────────────────────────────────────────────────────

const Day: React.FC<Props> = ({ hospitalId, canFix, onOpenReaders, onOpenPerson }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [date, setDate] = useState(today);
  const isToday = date === today;
  const { data, isLoading, isError } = useAttendanceDay(hospitalId, date, isToday);
  const { data: unlinked = [] } = useUnmappedDeviceUsers(onOpenReaders ? hospitalId : '');
  const [filter, setFilter] = useState<DayFilter>('all');
  const [search, setSearch] = useState('');
  const [fixing, setFixing] = useState<CorrectionTarget | null>(null);

  const rows = data?.rows ?? [];
  const options = dayFilters(rows, isToday);
  const on = options.some(o => o.id === filter) ? filter : 'all';
  const q = search.trim().toLowerCase();
  const shown = rows.filter(r => inFilter(r, on) && (!q || `${r.name} ${r.employeeCode} ${r.designation}`.toLowerCase().includes(q)));
  const move = (n: number) => setDate(d => format(addDays(parseISO(d), n), 'yyyy-MM-dd'));

  const correct = (r: AttendanceDayRow) => setFixing({
    employeeId: r.employeeId, employeeName: r.name, attendanceDate: date, punchIn: r.punchIn ?? undefined, punchOut: r.punchOut ?? undefined,
    status: r.state === 'ABSENT' ? 'ABSENT' : r.state === 'LEAVE' ? 'ON_LEAVE' : r.minutesLate ? 'LATE' : 'PRESENT',
  });

  return (
    <div className="space-y-4">
      {onOpenReaders && unlinked.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-gray-200 bg-white px-4 py-2 text-sm dark:border-gray-800 dark:bg-gray-900">
          <span><span className="font-semibold">{unlinked.length === 1 ? '1 reader ID has no name.' : `${unlinked.length} reader IDs have no name.`}</span> Their punches are not counted yet.</span>
          <button type="button" onClick={onOpenReaders} className="h-11 font-semibold text-[#0f5fb8] underline">Link IDs</button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Stepper back="Day before" next="Day after" onBack={() => move(-1)} onNext={() => move(1)} nextOff={date >= today}>
          <input type="date" aria-label="Day" value={date} max={today} onChange={e => e.target.value && setDate(e.target.value > today ? today : e.target.value)} className={PICK} />
        </Stepper>
        <span className="text-sm text-gray-600 dark:text-gray-400">{isToday ? 'Today' : longDay(date)}</span>
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <Filters<DayFilter> value={on} onChange={setFilter} options={options} />
        <SearchBox value={search} onChange={setSearch} placeholder="Find a name or role" />
      </div>

      <Box>
        {isLoading && <Empty>Loading attendance…</Empty>}
        {isError && <Empty>Attendance could not be loaded. Check the connection and open this page again.</Empty>}
        {data && shown.length === 0 && <Empty>{rows.length === 0 ? 'No staff added yet. Add them under Staff.' : 'Nobody matches. Clear the search or choose Everyone.'}</Empty>}
        {shown.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600 dark:bg-gray-800/60 dark:text-gray-400">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold sm:px-4">Staff</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold md:table-cell">Shift</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold sm:table-cell">In</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold sm:table-cell">Out</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold md:table-cell">Hours</th>
                <th scope="col" className="px-2 py-2.5 font-semibold sm:px-4">Status</th>
                {canFix && <th scope="col" className="px-2 py-2.5 sm:px-4"><span className="sr-only">Correct</span></th>}
              </tr>
            </thead>
            <tbody>
              {shown.map(r => {
                const w = dayWords(r, isToday);
                return (
                  <tr key={r.employeeId} className="border-t border-gray-100 dark:border-gray-800">
                    <th scope="row" className="px-3 py-2 font-normal sm:px-4">
                      <button type="button" onClick={() => onOpenPerson(r.employeeId, date.slice(0, 7))} className="block py-1 text-left font-medium text-[#0f5fb8] hover:underline">{r.name}</button>
                      <span className="block text-gray-500">{r.designation}</span>
                      {r.punchIn && <span className="block tabular-nums text-gray-600 dark:text-gray-400 sm:hidden">In {clock(r.punchIn)}{r.punchOut ? `, out ${clock(r.punchOut)}` : ''}</span>}
                    </th>
                    <td className="hidden px-4 py-2 md:table-cell">
                      {r.shiftName
                        ? <><span className="block">{r.shiftName}</span><span className="block text-gray-500">{shortClock(r.shiftStart)} to {shortClock(r.shiftEnd)}</span></>
                        : <span className="text-gray-500">No duty plan</span>}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-2 tabular-nums sm:table-cell">{clock(r.punchIn) || '–'}</td>
                    <td className="hidden whitespace-nowrap px-4 py-2 tabular-nums sm:table-cell">{clock(r.punchOut) || '–'}</td>
                    <td className="hidden whitespace-nowrap px-4 py-2 tabular-nums md:table-cell">{hours(r.minutesWorked) || '–'}</td>
                    <td className="px-2 py-2 sm:px-4">
                      <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold ${TONE[w.tone]}`}>{w.text}</span>
                      {w.note && <span className="block text-amber-800 dark:text-amber-300">{w.note}</span>}
                      {r.correctedByHr && r.punchIn && <span className="block text-gray-500">Corrected by HR</span>}
                    </td>
                    {canFix && <td className="px-2 py-2 text-right sm:px-4"><button type="button" onClick={() => correct(r)} aria-label={`Correct ${r.name}`} className="h-11 text-[#0f5fb8] underline">Correct</button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Box>
      {rows.length > 0 && rows.every(r => !r.shiftName) && (
        <p className="text-sm text-gray-600 dark:text-gray-400">Nobody is on the duty plan this day, so nobody can be marked late. Plan shifts under Duties.</p>
      )}
      <AttendanceOverrideDialog target={fixing} onClose={() => setFixing(null)} />
    </div>
  );
};

// ─── To fix ──────────────────────────────────────────────────────────────────

const ToFix: React.FC<Props> = ({ hospitalId, canFix, canLeave, onOpenReaders, onOpenPerson }) => {
  const thisMonth = format(new Date(), 'yyyy-MM');
  // Payroll sends people here for the month being paid.
  const [params] = useSearchParams();
  const asked = params.get('month') ?? '';
  const [month, setMonth] = useState(/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked <= thisMonth ? asked : thisMonth);
  const [year, number] = month.split('-').map(Number);
  const { data, isLoading, isError } = useAttendanceToFix(hospitalId, year, number);
  const save = useSetAttendanceOverride();
  const [busy, setBusy] = useState('');
  const [fixing, setFixing] = useState<CorrectionTarget | null>(null);
  const [leave, setLeave] = useState<AttendanceToFixItem | null>(null);
  const items = data?.items ?? [];
  const move = (n: number) => setMonth(m => format(addMonths(parseISO(`${m}-01`), n), 'yyyy-MM'));
  const keyOf = (i: AttendanceToFixItem) => `${i.employeeId}|${i.date}`;

  const settle = async (i: AttendanceToFixItem, body: { status: AttendanceOverrideStatus; punchOut?: string; reason: string }, done: string) => {
    setBusy(keyOf(i));
    try {
      const res = await save.mutateAsync({ employeeId: i.employeeId, attendanceDate: i.date.slice(0, 10), ...body });
      if (res.success) toast.success(done); else toast.error(res.message || 'Not saved. Try again.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Not saved. Try again.');
    } finally {
      setBusy('');
    }
  };

  const openDialog = (i: AttendanceToFixItem) => setFixing({
    employeeId: i.employeeId, employeeName: i.name, attendanceDate: i.date, punchIn: i.punchIn ?? undefined,
    status: i.kind === 'NO_PUNCH_OUT' ? ((i.status as AttendanceOverrideStatus) || 'PRESENT') : 'PRESENT',
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Stepper back="Month before" next="Month after" onBack={() => move(-1)} onNext={() => move(1)} nextOff={month >= thisMonth}>
          <span className={`${PICK} inline-flex items-center`}>{format(parseISO(`${month}-01`), 'MMMM yyyy')}</span>
        </Stepper>
      </div>

      <Box>
        {isLoading && <Empty>Loading…</Empty>}
        {isError && <Empty>The list could not be loaded. Check the connection and open this page again.</Empty>}
        {data && items.length === 0 && <Empty>Nothing to fix in {format(parseISO(`${month}-01`), 'MMMM')}.</Empty>}
        <ul>
          {items.map(i => {
            const out = i.kind === 'NO_PUNCH_OUT';
            const endsNextDay = !!i.shiftEnd && i.shiftEnd.slice(0, 10) !== i.date.slice(0, 10);
            const usable = out && i.shiftEnd && i.punchIn && i.shiftEnd > i.punchIn;
            const waiting = busy === keyOf(i);
            return (
              <li key={keyOf(i)} className="flex flex-col gap-3 border-b border-gray-100 px-4 py-3 text-sm last:border-0 dark:border-gray-800 md:flex-row md:items-center">
                <div className="md:w-52 md:flex-none">
                  <button type="button" onClick={() => onOpenPerson(i.employeeId, month)} className="block py-1 text-left font-medium text-[#0f5fb8] hover:underline">{i.name}</button>
                  <div className="text-gray-500">{i.designation}</div>
                </div>
                <div className="md:w-28 md:flex-none">{longDay(i.date)}</div>
                <div className="flex-1">
                  <div>{out ? `In ${clock(i.punchIn)}, no punch out` : 'No punch, no leave'}</div>
                  <div className="text-gray-500">
                    {i.leaveWaiting ? 'Leave asked for, waiting for a decision'
                      : i.shiftStart ? `Shift ${shortClock(i.shiftStart)} to ${shortClock(i.shiftEnd)}${endsNextDay ? ', next morning' : ''}`
                      : out ? 'No duty plan' : 'Not a weekly off'}
                  </div>
                </div>
                {(canFix || canLeave) && (
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    {out && canFix && (usable ? (
                      <>
                        <Button className="h-11" disabled={waiting} onClick={() => settle(i,
                          { status: (i.status as AttendanceOverrideStatus) || 'PRESENT', punchOut: i.shiftEnd!, reason: 'No punch out; set to the end of the shift' },
                          `${i.name}: out set to ${shortClock(i.shiftEnd)}`)}>
                          {waiting ? 'Saving…' : `Set out to ${shortClock(i.shiftEnd)}`}
                        </Button>
                        <Button className="h-11" onClick={() => openDialog(i)}>Other time</Button>
                      </>
                    ) : <Button className="h-11" onClick={() => openDialog(i)}>Enter out time</Button>)}
                    {!out && canFix && (
                      <>
                        <Button className="h-11" disabled={waiting} onClick={() => settle(i, { status: 'ABSENT', reason: 'No punch and no leave' }, `${i.name}: marked absent`)}>
                          {waiting ? 'Saving…' : 'Mark absent'}
                        </Button>
                        <Button className="h-11" onClick={() => openDialog(i)}>Was present</Button>
                      </>
                    )}
                    {!out && canLeave && !i.leaveWaiting && <Button className="h-11" onClick={() => setLeave(i)}>Enter leave</Button>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Box>

      <p className="text-sm text-gray-600 dark:text-gray-400">
        A day with no punch out is paid as a full day until it is fixed. A day with no punch and no leave is not paid. The reader’s own punches are kept, and every fix is saved with your name and the reason.
      </p>
      {!!data?.staffWithoutAttendance && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {data.staffWithoutAttendance} staff have no punches yet, so their days are not checked here.
          {onOpenReaders && <> <button type="button" onClick={onOpenReaders} className="font-semibold text-[#0f5fb8] underline">Link their reader IDs</button></>}
        </p>
      )}

      <AttendanceOverrideDialog target={fixing} onClose={() => setFixing(null)} />
      {leave && <EnterLeaveDialog hospitalId={hospitalId} staffId={leave.employeeId} date={leave.date.slice(0, 10)} onClose={() => setLeave(null)} />}
    </div>
  );
};
