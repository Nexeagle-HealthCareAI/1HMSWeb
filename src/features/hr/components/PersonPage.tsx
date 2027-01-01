import React, { useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStaffHr, type MyAttendanceDay } from '../selfServiceApi';
import type { AttendanceOverrideStatus } from '../types';
import { AttendanceOverrideDialog, type CorrectionTarget } from './AttendanceOverrideDialog';
import { EnterLeaveDialog } from './EnterLeaveDialog';
import { Box, Button, Empty, Row, leaveName, range } from './HrUi';
import { DayDetail, MonthCalendar, monthSummary } from './MonthCalendar';
import { WeeklyOffRow } from './WeeklyOffs';

interface Props {
  hospitalId: string;
  employeeId: string;
  /** "2026-12" */
  month: string;
  onMonth: (month: string) => void;
  onBack: () => void;
  canFix: boolean;
  canLeave: boolean;
  canStaff: boolean;
  /** Opens the Leave section, where waiting requests are decided. */
  onOpenLeave?: () => void;
}

const REQUEST: Record<string, { text: string; cls: string }> = {
  PENDING: { text: 'Waiting', cls: 'text-amber-800 dark:text-amber-300' },
  APPROVED: { text: 'Approved', cls: 'text-emerald-800 dark:text-emerald-300' },
  REJECTED: { text: 'Not approved', cls: 'text-red-800 dark:text-red-300' },
  CANCELLED: { text: 'Withdrawn', cls: 'text-gray-600 dark:text-gray-400' },
};

const correctionStatus = (d: MyAttendanceDay): AttendanceOverrideStatus =>
  (['LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE'] as string[]).includes(d.status) ? (d.status as AttendanceOverrideStatus) : 'PRESENT';

/** One person's leave and attendance, for HR. Most staff have no login, so this is where theirs is looked after. */
export const PersonPage: React.FC<Props> = ({ hospitalId, employeeId, month, onMonth, onBack, canFix, canLeave, canStaff, onOpenLeave }) => {
  const [year, number] = month.split('-').map(Number);
  const { data, isLoading, isError } = useStaffHr(hospitalId, employeeId, year, number);
  const [picked, setPicked] = useState('');
  const [fixing, setFixing] = useState<CorrectionTarget | null>(null);
  const [leaveOn, setLeaveOn] = useState<string | null>(null);

  const today = format(new Date(), 'yyyy-MM-dd');
  const thisMonth = today.slice(0, 7);
  const monthName = format(parseISO(`${month}-01`), 'MMMM yyyy');
  const days = data?.days ?? [];
  // Open on the day that needs attention: the latest one to fix, else today, else the 1st.
  const toFix = days.filter(d => d.status === 'MISSED_PUNCH' || d.status === 'NO_PUNCH');
  const selected = days.find(d => d.date === picked) ?? toFix[toFix.length - 1] ?? days.find(d => d.date === today) ?? days[0];
  const move = (n: number) => onMonth(format(addMonths(parseISO(`${month}-01`), n), 'yyyy-MM'));

  const correct = (d: MyAttendanceDay) => setFixing({
    employeeId, employeeName: data?.name ?? '', attendanceDate: d.date, punchIn: d.punchIn ?? undefined,
    // Offer the end of the planned shift when the out is missing.
    punchOut: d.punchOut ?? (d.status === 'MISSED_PUNCH' && d.shiftEnd && d.punchIn && d.shiftEnd > d.punchIn ? d.shiftEnd : undefined),
    status: correctionStatus(d),
  });

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex h-11 items-center gap-1 text-sm font-semibold text-[#0f5fb8]"><ChevronLeft className="h-5 w-5" /> Back</button>

      {isLoading && <Box><Empty>Loading…</Empty></Box>}
      {isError && <Box><Empty>This page could not be loaded. Check the connection and open it again.</Empty></Box>}

      {data && (
        <>
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{data.name}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">{[data.designation, data.departmentName, data.employeeCode].filter(Boolean).join(', ')}</p>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {data.hasReaderId ? 'Reader ID linked.' : 'No reader ID linked, so punches cannot arrive.'}{' '}
                {data.hasLogin ? 'Can apply for leave from their own 1HMS login.' : 'No 1HMS login, so HR enters leave for them.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canStaff && <label className="text-sm text-gray-600 dark:text-gray-400"><span className="mr-2">Weekly off</span><WeeklyOffRow hospitalId={hospitalId} employeeId={employeeId} canChange /></label>}
              {canLeave && <Button kind="primary" className="h-11" onClick={() => setLeaveOn(selected && selected.date >= today ? selected.date : today)}>Enter leave</Button>}
            </div>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-5">
            <section aria-label={`Attendance, ${monthName}`} className="space-y-3 rounded-md border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-900 sm:p-4 lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">{monthName}</h3>
                <div className="flex gap-1">
                  <Button aria-label="Month before" onClick={() => move(-1)} className="flex h-11 w-11 items-center justify-center !px-0"><ChevronLeft className="h-5 w-5" /></Button>
                  <Button aria-label="Month after" onClick={() => move(1)} disabled={month >= thisMonth} className="flex h-11 w-11 items-center justify-center !px-0"><ChevronRight className="h-5 w-5" /></Button>
                </div>
              </div>
              <MonthCalendar days={days} selected={selected?.date} onSelect={setPicked} />
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {monthSummary(days)}
                {data.firstPunch && data.firstPunch > `${month}-01` && data.firstPunch.slice(0, 7) === month ? ` First punch on ${format(parseISO(data.firstPunch), 'd MMM')}.` : ''}
              </p>
            </section>

            {selected && (
              <section aria-label="Chosen day" className="rounded-md border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900 lg:col-span-2">
                <DayDetail day={selected}>
                  {selected.date <= today && (canFix || canLeave) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {canFix && (
                        <Button kind={selected.status === 'MISSED_PUNCH' ? 'primary' : 'plain'} className="h-11" onClick={() => correct(selected)}>
                          {selected.status === 'MISSED_PUNCH' ? 'Enter out time' : selected.punchIn ? 'Correct this day' : 'Enter attendance'}
                        </Button>
                      )}
                      {canLeave && !selected.punchIn && !selected.leaveWaiting && selected.status !== 'ON_LEAVE' && selected.status !== 'WEEKLY_OFF' && selected.status !== 'HOLIDAY' && (
                        <Button className="h-11" onClick={() => setLeaveOn(selected.date)}>Enter leave</Button>
                      )}
                    </div>
                  )}
                </DayDetail>
              </section>
            )}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-5">
            <section aria-label="Leave requests" className="space-y-2 lg:col-span-3">
              <div className="flex min-h-[44px] items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">Leave requests</h3>
                {onOpenLeave && data.requests.some(r => r.status === 'PENDING') && <button type="button" onClick={onOpenLeave} className="h-11 text-sm font-semibold text-[#0f5fb8] underline">Decide waiting leave</button>}
              </div>
              <Box>
                {data.requests.length === 0 && <Empty>No leave asked for yet.</Empty>}
                {data.requests.map(r => {
                  const st = REQUEST[r.status] ?? REQUEST.PENDING;
                  return (
                    <Row key={r.id}>
                      <div className="min-w-0 flex-1 text-sm">
                        <div className="font-medium text-gray-900 dark:text-white">{leaveName(r.leaveType)}, {range(r.startDate, r.endDate)} ({r.totalDays} {Number(r.totalDays) === 1 ? 'day' : 'days'})</div>
                        {r.reason && <div className="text-gray-600 dark:text-gray-400">{r.reason}</div>}
                      </div>
                      <span className={`text-sm font-semibold ${st.cls}`}>{st.text}</span>
                    </Row>
                  );
                })}
              </Box>
            </section>
            <section aria-label="Leave left" className="space-y-2 lg:col-span-2">
              <h3 className="flex min-h-[44px] items-center text-base font-semibold text-gray-900 dark:text-white">Leave left in {data.year}</h3>
              <LeaveLeft balances={data.balances} />
            </section>
          </div>
        </>
      )}

      <AttendanceOverrideDialog target={fixing} onClose={() => setFixing(null)} />
      {leaveOn && <EnterLeaveDialog hospitalId={hospitalId} staffId={employeeId} date={leaveOn} onClose={() => setLeaveOn(null)} />}
    </div>
  );
};

export const LeaveLeft: React.FC<{ balances: { leaveType: string; left: number; used: number; pending: number }[] }> = ({ balances }) => (
  <Box>
    {balances.map(b => (
      <div key={b.leaveType} className="flex items-baseline justify-between gap-3 border-b border-gray-100 px-4 py-2 text-sm last:border-0 dark:border-gray-800">
        <span className="text-gray-700 dark:text-gray-300">{leaveName(b.leaveType)}</span>
        <span className="text-gray-600 dark:text-gray-400">
          <span className="font-medium tabular-nums text-gray-900 dark:text-white">{Number(b.left - b.pending).toLocaleString('en-IN')} left</span>
          {b.used > 0 ? `, ${b.used} used` : ''}{b.pending > 0 ? `, ${b.pending} waiting` : ''}
        </span>
      </div>
    ))}
  </Box>
);
