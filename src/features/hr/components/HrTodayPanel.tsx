import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Fingerprint, Loader2, ShieldAlert, UmbrellaOff, UserRound} from 'lucide-react';
import { toast } from 'sonner';
import { useAttendanceDay, useAttendanceToFix } from '../attendanceApi';
import { useDecideLeave, useLeaveRequests, useLicenseAlerts, useUnmappedDeviceUsers } from '../hrApi';
import { PageHead } from './HrUi';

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
  const { data: toFix } = useAttendanceToFix(hospitalId, Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  const { data: dayList } = useAttendanceDay(hospitalId, today, true);
  const { data: unmapped = [] } = useUnmappedDeviceUsers(canAttendance ? hospitalId : '');
  const { data: alerts = [] } = useLicenseAlerts(canSeeAlerts ? hospitalId : '');
  const decide = useDecideLeave();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const pending = leaves.filter(l => l.status === 'PENDING');
  const mine = canLeave ? pending.filter(l => l.canDecide !== false) : [];
  const withHead = pending.filter(l => l.canDecide === false && l.decidedBy === 'ADMIN_DOCTOR');
  const urgentAlerts = useMemo(() => alerts.filter(a => a.daysLeft <= 30), [alerts]);
  const missed = toFix?.items ?? [];
  const late = (dayList?.rows ?? []).filter(r => r.minutesLate);

  const act = (id: string, status: 'APPROVED' | 'REJECTED', why?: string) =>
    decide.mutate({ leaveId: id, status, reason: why }, {
      onSuccess: () => { toast.success(status === 'APPROVED' ? 'Leave approved' : 'Leave not approved'); setRejecting(null); setReason(''); },
      onError: (e: Error) => toast.error(e.message),
    });

  const nothing = mine.length === 0 && missed.length === 0 && late.length === 0 && unmapped.length === 0 && urgentAlerts.length === 0;

  return (
    <div className="max-w-3xl space-y-4">
      <PageHead title="Today" objective="What needs you today: leave to decide, punches to fix and licences to renew." />
      <section aria-label="Needs you today" className="rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 space-y-4">
        {leavesLoading && <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {!leavesLoading && nothing && (
          <p className="text-gray-600 dark:text-gray-400 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /> Nothing needs you today.</p>
        )}

        {mine.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2"><UmbrellaOff className="h-4 w-4" /> Leave to decide ({mine.length})</h3>
            <ul className="space-y-2">
              {mine.map(l => (
                <li key={l.id} className="rounded-md border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <div className="font-semibold text-gray-900 dark:text-white">{l.employeeName}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {LEAVE_LABEL[l.leaveType] || l.leaveType}, {format(parseISO(l.startDate), 'd MMM')}
                      {l.endDate !== l.startDate ? ` – ${format(parseISO(l.endDate), 'd MMM')}` : ''} ({l.totalDays} day{l.totalDays === 1 ? '' : 's'}) · {l.reason}
                    </div>
                    {l.decidedBy === 'ADMIN_DOCTOR' && <div className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">HR manager's own leave</div>}
                  </div>
                  {rejecting === l.id ? (
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <input aria-label="Reason for not approving" placeholder="Reason (optional)" value={reason} onChange={e => setReason(e.target.value)}
                        className="h-11 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 flex-1 min-w-[160px]" />
                      <button type="button" onClick={() => setRejecting(null)} className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold">Back</button>
                      <button type="button" disabled={decide.isPending} onClick={() => act(l.id, 'REJECTED', reason.trim() || undefined)}
                        className="h-11 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-semibold">Not approve</button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setRejecting(l.id); setReason(''); }}
                        className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-800">
                        Not approve
                      </button>
                      <button type="button" disabled={decide.isPending} onClick={() => act(l.id, 'APPROVED')}
                        className="h-11 px-4 rounded-md bg-[#0f5fb8] hover:bg-[#0c4f99] text-white text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap">
                        Approve
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {(missed.length > 0 || late.length > 0) && (
          <div className="rounded-md border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <Clock className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">Attendance</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {[missed.length ? `${missed.length} day${missed.length === 1 ? '' : 's'} to fix this month` : '', late.length ? `${late.length} late today` : ''].filter(Boolean).join(' · ')}
                {missed.length > 0 ? `: ${[...new Set(missed.map(m => m.name))].slice(0, 3).join(', ')}${new Set(missed.map(m => m.name)).size > 3 ? '…' : ''}` : ''}
              </div>
            </div>
            {canAttendance && <button type="button" onClick={() => onOpen('attendance')} className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">Fix attendance</button>}
          </div>
        )}

        {unmapped.length > 0 && (
          <div className="rounded-md border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <Fingerprint className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">{unmapped.length} reader ID{unmapped.length === 1 ? '' : 's'} not linked to anyone</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Their punches are held until each ID is linked to a staff member.</div>
            </div>
            <button type="button" onClick={() => onOpen('devices')} className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">Link IDs</button>
          </div>
        )}

        {urgentAlerts.length > 0 && (
          <div className="rounded-md border border-gray-200 dark:border-gray-800 p-3 flex flex-wrap items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-red-600" aria-hidden="true" />
            <div className="flex-1 min-w-[220px]">
              <div className="font-semibold text-gray-900 dark:text-white">{urgentAlerts.length} licence{urgentAlerts.length === 1 ? '' : 's'} expired or ending within 30 days</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {urgentAlerts.slice(0, 3).map(a => `${a.employeeName} (${a.documentName}${a.daysLeft < 0 ? ', expired' : `, ${a.daysLeft} days`})`).join(' · ')}
                {urgentAlerts.length > 3 ? '…' : ''}
              </div>
            </div>
            <button type="button" onClick={() => onOpen('licenses')} className="h-11 px-4 rounded-md border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800">See all</button>
          </div>
        )}
      </section>

      {withHead.length > 0 && (
        <p className="text-sm text-gray-700 dark:text-gray-300">
          With the Admin doctor to decide: {withHead.map(l => `${l.employeeName}, ${format(parseISO(l.startDate), 'd MMM')}`).join(' · ')}
        </p>
      )}
    </div>
  );
};
