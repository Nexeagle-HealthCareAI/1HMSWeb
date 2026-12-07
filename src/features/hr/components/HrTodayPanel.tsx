import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Fingerprint, Loader2, ShieldAlert, UmbrellaOff, UserRound, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAttendanceExceptions, useDecideLeave, useLeaveRequests, useLicenseAlerts, useUnmappedDeviceUsers } from '../hrApi';

const LEAVE_LABEL: Record<string, string> = { CASUAL: 'Casual', SICK: 'Sick', EARNED: 'Earned', COMP_OFF: 'Comp-off', CME: 'CME', MATERNITY: 'Maternity' };

type Tab = 'leave' | 'attendance' | 'devices' | 'licenses';

interface Props {
  hospitalId: string;
  canLeave: boolean;
  canAttendance: boolean;
  canSeeAlerts: boolean;
  onOpen: (tab: Tab) => void;
}

/**
 * HR's home: what needs someone today, in one list. Leave is decided right here; the rest opens the
 * screen where it is fixed.
 */
export const HrTodayPanel: React.FC<Props> = ({ hospitalId, canLeave, canAttendance, canSeeAlerts, onOpen }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: leaves = [], isLoading: leavesLoading } = useLeaveRequests(hospitalId);
  const { data: exceptions = [] } = useAttendanceExceptions(hospitalId, today, today);
  const { data: unmapped = [] } = useUnmappedDeviceUsers(canAttendance ? hospitalId : '');
  const { data: alerts = [] } = useLicenseAlerts(canSeeAlerts ? hospitalId : '');
  const decide = useDecideLeave();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const pending = leaves.filter(l => l.status === 'PENDING');
  const mine = canLeave ? pending.filter(l => l.canDecide !== false) : [];
  const withHead = pending.filter(l => l.canDecide === false && l.decidedBy === 'ADMIN_DOCTOR');
  const urgentAlerts = useMemo(() => alerts.filter(a => a.daysLeft <= 30), [alerts]);
  const missed = exceptions.filter(e => e.exceptionType === 'MISSING_OUT_PUNCH' || e.exceptionType === 'MISSING_IN_PUNCH');
  const late = exceptions.filter(e => e.exceptionType === 'LATE');

  const act = (id: string, status: 'APPROVED' | 'REJECTED', why?: string) =>
    decide.mutate({ leaveId: id, status, reason: why }, {
      onSuccess: () => { toast.success(status === 'APPROVED' ? 'Leave approved' : 'Leave not approved'); setRejecting(null); setReason(''); },
      onError: (e: Error) => toast.error(e.message),
    });

  const nothing = mine.length === 0 && missed.length === 0 && late.length === 0 && unmapped.length === 0 && urgentAlerts.length === 0;

  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      <section aria-labelledby="needs-h" className="lg:col-span-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 sm:p-5 space-y-4">
        <h2 id="needs-h" className="text-lg font-semibold text-gray-900 dark:text-white">Needs you today</h2>
        {leavesLoading && <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {!leavesLoading && nothing && (
          <p className="text-gray-600 dark:text-gray-400 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /> Nothing waiting. Everyone's leave and attendance is in order.</p>
        )}

        {mine.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2"><UmbrellaOff className="h-4 w-4" /> Leave to decide ({mine.length})</h3>
            <ul className="space-y-2">
              {mine.map(l => (
                <li key={l.id} className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <div className="font-semibold text-gray-900 dark:text-white">{l.employeeName}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {LEAVE_LABEL[l.leaveType] || l.leaveType}, {format(parseISO(l.startDate), 'd MMM')}
                      {l.endDate !== l.startDate ? ` – ${format(parseISO(l.endDate), 'd MMM')}` : ''} ({l.totalDays} day{l.totalDays === 1 ? '' : 's'}) · {l.reason}
                    </div>
                    {l.decidedBy === 'ADMIN_DOCTOR' && <div className="text-xs text-violet-700 dark:text-violet-300 mt-0.5">HR manager's own leave</div>}
                  </div>
                  {rejecting === l.id ? (
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <input aria-label="Reason for not approving" placeholder="Reason (optional)" value={reason} onChange={e => setReason(e.target.value)}
                        className="h-11 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 flex-1 min-w-[160px]" />
                      <button type="button" onClick={() => setRejecting(null)} className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold">Back</button>
                      <button type="button" disabled={decide.isPending} onClick={() => act(l.id, 'REJECTED', reason.trim() || undefined)}
                        className="h-11 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold">Not approve</button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setRejecting(l.id); setReason(''); }}
                        className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-800">
                        <XCircle className="h-4 w-4" /> Not approve
                      </button>
                      <button type="button" disabled={decide.isPending} onClick={() => act(l.id, 'APPROVED')}
                        className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap">
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {(missed.length > 0 || late.length > 0) && (
          <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <Clock className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">Attendance today</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {[missed.length ? `${missed.length} missed punch${missed.length === 1 ? '' : 'es'}` : '', late.length ? `${late.length} late` : ''].filter(Boolean).join(' · ')}
                {missed.length > 0 ? `: ${missed.slice(0, 3).map(m => m.employeeName).join(', ')}${missed.length > 3 ? '…' : ''}` : ''}
              </div>
            </div>
            {canAttendance && <button type="button" onClick={() => onOpen('attendance')} className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">Fix attendance</button>}
          </div>
        )}

        {unmapped.length > 0 && (
          <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <Fingerprint className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">{unmapped.length} reader ID{unmapped.length === 1 ? '' : 's'} not linked to anyone</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Their punches are held until each ID is linked to a staff member.</div>
            </div>
            <button type="button" onClick={() => onOpen('devices')} className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">Link IDs</button>
          </div>
        )}

        {urgentAlerts.length > 0 && (
          <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-red-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">{urgentAlerts.length} licence{urgentAlerts.length === 1 ? '' : 's'} expired or ending within 30 days</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {urgentAlerts.slice(0, 3).map(a => `${a.employeeName} (${a.documentName}${a.daysLeft < 0 ? ', expired' : `, ${a.daysLeft} days`})`).join(' · ')}
                {urgentAlerts.length > 3 ? '…' : ''}
              </div>
            </div>
            <button type="button" onClick={() => onOpen('licenses')} className="h-11 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">See all</button>
          </div>
        )}
      </section>

      <aside className="space-y-4">
        {withHead.length > 0 && (
          <section className="rounded-xl bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 p-4">
            <h2 className="font-semibold text-violet-900 dark:text-violet-200">With the Admin doctor</h2>
            <p className="text-sm text-violet-800 dark:text-violet-300 mt-1">
              {withHead.map(l => `${l.employeeName}, ${format(parseISO(l.startDate), 'd MMM')}`).join(' · ')}
            </p>
          </section>
        )}
        <section className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-2">
          <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2"><UserRound className="h-4 w-4" /> Your own leave</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">Apply and see your own attendance on your page. Nobody approves their own request.</p>
          <Link to="/my-hr" className="inline-flex h-11 items-center px-4 rounded-xl bg-[#0f5fb8] hover:bg-[#0c4f99] text-white text-sm font-semibold">My leave and attendance</Link>
        </section>
      </aside>
    </div>
  );
};
