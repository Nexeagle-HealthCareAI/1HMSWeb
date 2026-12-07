import React, { useEffect, useMemo, useState } from 'react';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { CalendarCheck2, ChevronLeft, ChevronRight, Clock, Loader2, Send, UmbrellaOff } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/store';
import { fetchAndStoreUserPermissions } from '@/features/auth/services/authApi';
import type { LeaveType } from '../types';
import { useApplyMyLeave, useCancelMyLeave, useMyHr, type MyAttendanceDay } from '../selfServiceApi';
import { useHrLook } from '../useHrLook';

const LEAVE_LABEL: Record<string, string> = {
  CASUAL: 'Casual',
  SICK: 'Sick',
  EARNED: 'Earned',
  COMP_OFF: 'Comp-off',
  CME: 'CME',
  MATERNITY: 'Maternity',
};

/** Colour and short label for each day in the calendar. Never colour alone: every day also carries its label. */
const DAY_STYLE: Record<string, { label: string; cls: string }> = {
  PRESENT: { label: 'Present', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800' },
  LATE: { label: 'Late', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800' },
  HALF_DAY: { label: 'Half day', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800' },
  MISSED_PUNCH: { label: 'Missed punch', cls: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-800' },
  ABSENT: { label: 'Absent', cls: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800' },
  ON_LEAVE: { label: 'Leave', cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800' },
  WEEKLY_OFF: { label: 'Off', cls: 'bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-800/60 dark:text-gray-400 dark:border-gray-700' },
  HOLIDAY: { label: 'Holiday', cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800' },
  NONE: { label: '', cls: 'bg-white text-gray-400 border-gray-100 dark:bg-gray-900 dark:text-gray-500 dark:border-gray-800' },
};

const STATUS_CHIP: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Waiting', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800' },
  APPROVED: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800' },
  REJECTED: { label: 'Not approved', cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800' },
  CANCELLED: { label: 'Withdrawn', cls: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700' },
};

// Same reading of punch times as the HR attendance screens.
const time = (iso?: string | null) => (iso ? format(new Date(iso), 'HH:mm') : '');
const shortTime = (t: string) => t.slice(0, 5);

function dayTitle(d: MyAttendanceDay) {
  const label = DAY_STYLE[d.status]?.label || d.status;
  const punches = d.punchIn ? ` · in ${time(d.punchIn)}${d.punchOut ? `, out ${time(d.punchOut)}` : ''}` : '';
  return `${format(parseISO(d.date), 'EEE d MMM')}: ${label || 'Nothing recorded'}${punches}`;
}

export const MyHrPage: React.FC = () => {
  useHrLook();
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const [month, setMonth] = useState(() => new Date());
  const { data, isLoading, isError } = useMyHr(hospitalId, month.getFullYear(), month.getMonth() + 1);
  const apply = useApplyMyLeave();
  // Picks up HR switches the Admin doctor gave since sign-in, so the 1HR Suite link appears.
  useEffect(() => {
    const s = useAuthStore.getState();
    const userId = s.getUserId();
    const token = s.getToken();
    if (userId && token) void fetchAndStoreUserPermissions(userId, token);
  }, []);
  const cancel = useCancelMyLeave();

  const today = format(new Date(), 'yyyy-MM-dd');
  const [form, setForm] = useState({ leaveType: 'CASUAL' as LeaveType, startDate: today, endDate: today, isHalfDay: false, reason: '' });

  const leading = useMemo(() => {
    if (!data?.days?.length) return 0;
    const first = parseISO(data.days[0].date).getDay(); // 0 = Sunday
    return (first + 6) % 7; // weeks start on Monday
  }, [data?.days]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const d of data?.days ?? []) c[d.status] = (c[d.status] || 0) + 1;
    return c;
  }, [data?.days]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.reason.trim()) { toast.error('Say why you need the leave.'); return; }
    apply.mutate(
      { hospitalId, ...form, endDate: form.isHalfDay ? form.startDate : form.endDate, reason: form.reason.trim() },
      {
        onSuccess: r => {
          toast.success(r.status === 'APPROVED' ? (r.message || 'Leave recorded.') : `${r.message || 'Leave sent.'} ${r.approverText || ''}`.trim());
          setForm(f => ({ ...f, reason: '', isHalfDay: false }));
        },
        onError: err => toast.error(err.message),
      },
    );
  };

  if (!hospitalId) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My leave and attendance</h1>
          {data?.linked && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {data.name}{data.designation ? `, ${data.designation}` : ''}{data.departmentName ? ` · ${data.departmentName}` : ''}
            </p>
          )}
          </div>
          {(data?.isHead || data?.isManager) && (
            <Link to="/hr" className="h-11 inline-flex items-center px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-white dark:hover:bg-gray-900">
              Open 1HR Suite
            </Link>
          )}
        </header>

        {isLoading && (
          <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading your page…</div>
        )}
        {isError && <p className="text-red-600">Your HR page could not be loaded. Check the connection and try again.</p>}

        {data && !data.linked && (
          <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 p-5 text-amber-900 dark:text-amber-200">
            <p className="font-semibold">Your login is not linked to a staff record yet</p>
            <p className="text-sm mt-1">{data.message}</p>
          </div>
        )}

        {data?.linked && (
          <>
            {/* Leave left */}
            <section aria-labelledby="left-h" className="space-y-3">
              <h2 id="left-h" className="text-lg font-semibold text-gray-900 dark:text-white">Leave left in {data.year}</h2>
              <div className="overflow-hidden rounded-md border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
                {data.balances.map(b => (
                  <div key={b.leaveType} className="flex items-baseline justify-between gap-3 border-b border-gray-100 px-4 py-2 text-sm last:border-0 dark:border-gray-800">
                    <span className="text-gray-700 dark:text-gray-300">{LEAVE_LABEL[b.leaveType] || b.leaveType}</span>
                    <span className="text-gray-500 dark:text-gray-400">
                      <span className="font-medium tabular-nums text-gray-900 dark:text-white">{Number(b.left - b.pending).toLocaleString('en-IN')} left</span>
                      {b.used > 0 ? ` · ${b.used} used` : ''}{b.pending > 0 ? ` · ${b.pending} waiting` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid lg:grid-cols-5 gap-6 items-start">
              {/* Attendance calendar */}
              <section aria-labelledby="cal-h" className="lg:col-span-3 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="cal-h" className="text-lg font-semibold text-gray-900 dark:text-white">Attendance, {format(month, 'MMMM yyyy')}</h2>
                  <div className="flex gap-1">
                    <button type="button" aria-label="Previous month" onClick={() => setMonth(m => subMonths(m, 1))}
                      className="h-11 w-11 rounded-md border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800">
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button type="button" aria-label="Next month" onClick={() => setMonth(m => addMonths(m, 1))}
                      className="h-11 w-11 rounded-md border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800">
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-gray-500 dark:text-gray-400">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d}>{d}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: leading }).map((_, i) => <div key={`b${i}`} />)}
                  {data.days.map(d => {
                    const s = DAY_STYLE[d.status] || DAY_STYLE.NONE;
                    const isToday = d.date === today;
                    return (
                      <div key={d.date} title={dayTitle(d)}
                        className={`min-h-[56px] rounded-md border p-1.5 flex flex-col ${s.cls} ${isToday ? 'ring-2 ring-[#0f5fb8]' : ''}`}>
                        <span className="text-sm font-bold tabular-nums">{parseISO(d.date).getDate()}</span>
                        <span className="text-[11px] leading-tight">{s.label}</span>
                        {d.punchIn && <span className="text-[11px] leading-tight tabular-nums">{time(d.punchIn)}{d.punchOut ? `–${time(d.punchOut)}` : ''}</span>}
                      </div>
                    );
                  })}
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {[
                    counts.PRESENT ? `${counts.PRESENT} present` : '',
                    counts.LATE ? `${counts.LATE} late` : '',
                    counts.ON_LEAVE ? `${counts.ON_LEAVE} on leave` : '',
                    counts.MISSED_PUNCH ? `${counts.MISSED_PUNCH} missed punch` : '',
                    counts.ABSENT ? `${counts.ABSENT} absent` : '',
                  ].filter(Boolean).join(' · ') || 'Nothing recorded this month yet.'}
                  {counts.MISSED_PUNCH ? ' Tell HR about a missed punch so they can fix it.' : ''}
                </p>
              </section>

              {/* Apply */}
              <section aria-labelledby="apply-h" className="lg:col-span-2 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
                <h2 id="apply-h" className="text-lg font-semibold text-gray-900 dark:text-white">Apply for leave</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{data.approverText}</p>
                <form onSubmit={submit} className="mt-4 space-y-3">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Kind of leave
                    <select value={form.leaveType} onChange={e => setForm(f => ({ ...f, leaveType: e.target.value as LeaveType }))}
                      className="mt-1 w-full h-11 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3">
                      {data.balances.map(b => <option key={b.leaveType} value={b.leaveType}>{LEAVE_LABEL[b.leaveType] || b.leaveType} ({b.left - b.pending} left)</option>)}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      From
                      <input type="date" required value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value, endDate: f.endDate < e.target.value ? e.target.value : f.endDate }))}
                        className="mt-1 w-full h-11 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3" />
                    </label>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      To
                      <input type="date" required disabled={form.isHalfDay} min={form.startDate} value={form.isHalfDay ? form.startDate : form.endDate}
                        onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                        className="mt-1 w-full h-11 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 disabled:opacity-60" />
                    </label>
                  </div>
                  <label className="flex items-center gap-3 min-h-[44px] text-sm text-gray-700 dark:text-gray-300">
                    <input type="checkbox" className="h-5 w-5" checked={form.isHalfDay} onChange={e => setForm(f => ({ ...f, isHalfDay: e.target.checked }))} />
                    Half a day
                  </label>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Reason
                    <textarea rows={2} required maxLength={500} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                      className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2" />
                  </label>
                  <button type="submit" disabled={apply.isPending}
                    className="w-full h-11 rounded-md bg-[#0f5fb8] hover:bg-[#0c4f99] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
                    {apply.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {data.isHead ? 'Record leave' : 'Send request'}
                  </button>
                </form>
              </section>
            </div>

            <div className="grid lg:grid-cols-5 gap-6 items-start">
              {/* My requests */}
              <section aria-labelledby="req-h" className="lg:col-span-3 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 sm:p-5 space-y-3">
                <h2 id="req-h" className="text-lg font-semibold text-gray-900 dark:text-white">My requests</h2>
                {data.requests.length === 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2"><UmbrellaOff className="h-4 w-4" /> No leave requests yet.</p>
                )}
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {data.requests.map(r => {
                    const chip = STATUS_CHIP[r.status] || STATUS_CHIP.PENDING;
                    return (
                      <li key={r.id} className="py-3 flex flex-wrap items-center gap-3">
                        <div className="flex-1 min-w-[200px]">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {LEAVE_LABEL[r.leaveType] || r.leaveType}, {format(parseISO(r.startDate), 'd MMM')}
                            {r.endDate !== r.startDate ? ` – ${format(parseISO(r.endDate), 'd MMM')}` : ''} ({r.totalDays} day{r.totalDays === 1 ? '' : 's'})
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">
                            {r.status === 'PENDING' && (r.decidedBy === 'ADMIN_DOCTOR' ? 'Waiting for the Admin doctor' : 'Waiting for HR')}
                            {r.status === 'APPROVED' && (r.approvedByName ? `Approved by ${r.approvedByName}` : 'Approved')}
                            {r.status === 'REJECTED' && (r.rejectionReason ? `Reason: ${r.rejectionReason}` : `Not approved${r.approvedByName ? ` by ${r.approvedByName}` : ''}`)}
                            {r.status === 'CANCELLED' && 'You withdrew this request'}
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${chip.cls}`}>{chip.label}</span>
                        {r.status === 'PENDING' && (
                          <button type="button" disabled={cancel.isPending}
                            onClick={() => cancel.mutate(r.id, { onSuccess: () => toast.success('Request withdrawn.'), onError: e => toast.error(e.message) })}
                            className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">
                            Withdraw
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Duties */}
              <section aria-labelledby="duty-h" className="lg:col-span-2 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 sm:p-5 space-y-3">
                <h2 id="duty-h" className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2"><CalendarCheck2 className="h-5 w-5" /> My duties this week</h2>
                {data.duties.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">No duties planned for the next seven days.</p>}
                <ul className="space-y-2">
                  {data.duties.map(d => (
                    <li key={`${d.date}-${d.shiftName}`} className="flex items-center justify-between gap-3 rounded-md border border-gray-100 dark:border-gray-800 px-3 py-2">
                      <span className="font-medium text-gray-900 dark:text-white">{format(parseISO(d.date), 'EEE d MMM')}</span>
                      <span className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                        <Clock className="h-4 w-4" /> {d.shiftName} {shortTime(d.start)}–{shortTime(d.end)}{d.isOnCall ? ', on call' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default MyHrPage;
