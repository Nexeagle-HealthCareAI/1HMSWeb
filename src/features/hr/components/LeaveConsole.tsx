import React, { useState } from 'react';
import { toast } from 'sonner';
import { EnterLeaveDialog } from './EnterLeaveDialog';
import { Overlay } from './RosterDialogs';
import { useLeaveRequests, useDecideLeave } from '../hrApi';
import type { HrLeaveRequest, LeaveStatus } from '../types';
import { Box, Button, Empty, Filters, PageHead, Row, SearchBox, leaveName, range } from './HrUi';

/** Who decides a request the viewer may not decide themselves. */
function decidedByText(req: HrLeaveRequest): string {
  if (req.decidedBy === 'ADMIN_DOCTOR') return 'Goes to the Admin doctor';
  if (req.decidedBy === 'RECORDED') return 'Recorded by the Admin doctor';
  return 'Your own request: another HR manager or the Admin doctor decides it';
}

const STATUS_TEXT: Record<string, { text: string; cls: string }> = {
  PENDING: { text: 'Waiting', cls: 'text-amber-700' },
  APPROVED: { text: 'Approved', cls: 'text-green-700' },
  REJECTED: { text: 'Not approved', cls: 'text-red-700' },
  CANCELLED: { text: 'Withdrawn', cls: 'text-gray-500' },
};

export const LeaveConsole: React.FC<{ hospitalId: string; onOpenPerson: (employeeId: string, month: string) => void }> = ({ hospitalId, onOpenPerson }) => {
  const { data: leaves, isLoading, isError } = useLeaveRequests(hospitalId);
  const decideLeave = useDecideLeave();

  const [filter, setFilter] = useState<LeaveStatus | 'ALL'>('PENDING');
  const [search, setSearch] = useState('');
  const [entering, setEntering] = useState(false);
  const [rejecting, setRejecting] = useState<HrLeaveRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const all = leaves ?? [];
  const count = (s: LeaveStatus) => all.filter(l => l.status === s).length;
  const q = search.trim().toLowerCase();
  const shown = all.filter(l =>
    (filter === 'ALL' || l.status === filter) &&
    (!q || l.employeeName.toLowerCase().includes(q) || l.employeeCode.toLowerCase().includes(q)));

  const decide = (req: HrLeaveRequest, status: LeaveStatus, reason?: string) => {
    decideLeave.mutate({ leaveId: req.id, status, reason }, {
      onSuccess: () => {
        toast.success(status === 'APPROVED' ? `${req.employeeName}'s leave approved.` : `${req.employeeName}'s leave not approved.`);
        setRejecting(null);
      },
      onError: e => toast.error(e instanceof Error ? e.message : 'Could not update the leave'),
    });
  };

  return (
    <div className="space-y-4">
      <PageHead
        title="Leave"
        objective="Decide waiting leave, or enter leave for someone."
        actions={<Button kind="primary" onClick={() => setEntering(true)}>Enter leave</Button>}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Filters<LeaveStatus | 'ALL'>
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'PENDING', label: 'Waiting', count: count('PENDING') },
            { id: 'APPROVED', label: 'Approved', count: count('APPROVED') },
            { id: 'REJECTED', label: 'Not approved', count: count('REJECTED') },
            { id: 'ALL', label: 'All', count: all.length },
          ]}
        />
        <SearchBox value={search} onChange={setSearch} placeholder="Find a name or staff ID" />
      </div>

      <Box>
        {isLoading && <Empty>Loading leave…</Empty>}
        {isError && <Empty>Leave could not be loaded. Check the connection and open this page again.</Empty>}
        {!isLoading && !isError && shown.length === 0 && (
          <Empty>{q ? 'Nobody by that name here.' : filter === 'PENDING' ? 'No leave is waiting for a decision.' : 'Nothing to show.'}</Empty>
        )}
        {shown.map(req => {
          const st = STATUS_TEXT[req.status] ?? { text: req.status, cls: 'text-gray-600' };
          return (
            <Row key={req.id}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  <button type="button" onClick={() => onOpenPerson(req.employeeId, String(req.startDate).slice(0, 7))} className="font-medium text-[#0f5fb8] hover:underline">{req.employeeName}</button> <span className="font-normal text-gray-500">{req.departmentName}</span>
                </div>
                <div className="text-sm text-gray-700 dark:text-gray-300">
                  {leaveName(req.leaveType)}, {range(req.startDate, req.endDate)} ({req.totalDays} {Number(req.totalDays) === 1 ? 'day' : 'days'})
                  {req.reason ? <span className="text-gray-500"> · {req.reason}</span> : null}
                </div>
                {req.status === 'REJECTED' && req.rejectionReason && <div className="text-xs text-red-700">Reason: {req.rejectionReason}</div>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {req.status === 'PENDING' && req.canDecide === false && <span className="text-xs text-gray-500">{decidedByText(req)}</span>}
                {req.status === 'PENDING' && req.canDecide !== false && (
                  <>
                    <Button onClick={() => { setRejectReason(''); setRejecting(req); }} disabled={decideLeave.isPending}>Not approve</Button>
                    <Button kind="primary" onClick={() => decide(req, 'APPROVED')} disabled={decideLeave.isPending}>Approve</Button>
                  </>
                )}
                {req.status !== 'PENDING' && <span className={`text-sm ${st.cls}`}>{st.text}</span>}
              </div>
            </Row>
          );
        })}
      </Box>

      {entering && <EnterLeaveDialog hospitalId={hospitalId} onClose={() => setEntering(false)} />}
      {rejecting && (
        <Overlay title={`Not approve ${rejecting.employeeName}'s leave`} onClose={() => setRejecting(null)}
          footer={<>
            <Button className="flex-1" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button kind="danger" className="flex-1" disabled={!rejectReason.trim() || decideLeave.isPending}
              onClick={() => decide(rejecting, 'REJECTED', rejectReason.trim())}>Not approve</Button>
          </>}>
          <label className="text-sm text-gray-700">Reason. {rejecting.employeeName} will see this.</label>
          <textarea rows={3} value={rejectReason} onChange={e => setRejectReason(e.target.value)}
            className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-[#0f5fb8]"
            placeholder="For example, the ward is short that week. Please pick other dates." />
        </Overlay>
      )}
    </div>
  );
};
