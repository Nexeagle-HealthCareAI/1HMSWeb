// ─── Enter a leave application for a staff member ──────────────────────────
// For the request a nurse hands in on paper or sends on WhatsApp. It is saved
// as pending and approved or rejected from the Leave Console like any other.

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Overlay } from './RosterDialogs';
import { useApplyLeave, useHrEmployees, useStaffLeaveBalance, type ApplyLeaveRequest } from '../hrApi';

const TYPES: { value: ApplyLeaveRequest['leaveType']; label: string; key?: 'casualLeaveBalance' | 'sickLeaveBalance' | 'earnedLeaveBalance' | 'compOffBalance' | 'cmeLeaveBalance' }[] = [
  { value: 'CASUAL', label: 'Casual', key: 'casualLeaveBalance' },
  { value: 'SICK', label: 'Sick', key: 'sickLeaveBalance' },
  { value: 'EARNED', label: 'Earned', key: 'earnedLeaveBalance' },
  { value: 'COMP_OFF', label: 'Comp-off', key: 'compOffBalance' },
  { value: 'CME', label: 'CME', key: 'cmeLeaveBalance' },
  { value: 'MATERNITY', label: 'Maternity' },
];

export const EnterLeaveDialog: React.FC<{ hospitalId: string; onClose: () => void; staffId?: string; date?: string }> = ({ hospitalId, onClose, staffId, date }) => {
  const { data: staff = [] } = useHrEmployees({ hospitalId, isActive: true });
  const apply = useApplyLeave();
  const today = new Date().toISOString().slice(0, 10);
  const [employeeId, setEmployeeId] = useState(staffId ?? '');
  const [find, setFind] = useState('');
  const picked = staff.find(s => s.id === employeeId);
  const q = find.trim().toLowerCase();
  const matches = q ? staff.filter(s => `${s.firstName} ${s.lastName} ${s.employeeCode} ${s.designation}`.toLowerCase().includes(q)).slice(0, 6) : [];
  const [type, setType] = useState<ApplyLeaveRequest['leaveType']>('CASUAL');
  const [from, setFrom] = useState(date ?? today);
  const [to, setTo] = useState(date ?? today);
  const [half, setHalf] = useState(false);
  const [reason, setReason] = useState('');
  const year = Number((from || today).slice(0, 4));
  const { data: balance } = useStaffLeaveBalance(employeeId, hospitalId, year);

  const save = async () => {
    if (!employeeId) { toast.error('Pick the staff member.'); return; }
    try {
      const res = await apply.mutateAsync({ hospitalId, hrEmployeeId: employeeId, leaveType: type, startDate: from, endDate: half ? from : to, isHalfDay: half, reason });
      const days = res.totalDays ?? null;
      toast.success(`Leave entered for ${picked ? `${picked.firstName} ${picked.lastName}` : 'the staff member'}${days ? `, ${days} ${Number(days) === 1 ? 'day' : 'days'}` : ''}. It is waiting for approval.`);
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not enter the leave'); }
  };

  return (
    <Overlay title="Enter leave" onClose={onClose}
      footer={<Button className="flex-1 rounded-md" onClick={save} disabled={apply.isPending}>{apply.isPending ? 'Saving…' : 'Save for approval'}</Button>}>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600">Staff member *</Label>
        {picked ? (
          <div className="flex items-center justify-between rounded-md border border-gray-300 px-3 py-2 text-sm">
            <span>{picked.firstName} {picked.lastName} <span className="text-gray-500">· {picked.designation}</span></span>
            <button type="button" className="text-[#0f5fb8] underline" onClick={() => { setEmployeeId(''); setFind(''); }}>Change</button>
          </div>
        ) : (
          <div>
            <input
              autoFocus
              value={find}
              onChange={e => setFind(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && matches[0]) { e.preventDefault(); setEmployeeId(matches[0].id); } }}
              placeholder="Type a name or staff ID"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#0f5fb8]"
            />
            {q && (
              <div className="mt-1 overflow-hidden rounded-md border border-gray-200">
                {matches.length === 0 && <div className="px-3 py-2 text-sm text-gray-500">Nobody by that name.</div>}
                {matches.map(s => (
                  <button key={s.id} type="button" onClick={() => setEmployeeId(s.id)}
                    className="block w-full border-b border-gray-100 px-3 py-2 text-left text-sm last:border-0 hover:bg-gray-50">
                    {s.firstName} {s.lastName} <span className="text-gray-500">· {s.designation}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {employeeId && balance && (
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {TYPES.filter(t => t.key).map(t => (
            <div key={t.value} className={`rounded-md px-1 py-2 border text-xs ${type === t.value ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/30' : 'border-gray-200 dark:border-gray-800'}`}>
              <div className="font-bold text-gray-900 dark:text-white">{balance[t.key!]}</div>
              <div className="text-[10px] text-gray-500">{t.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600">Leave type *</Label>
        <Select value={type} onValueChange={v => setType(v as ApplyLeaveRequest['leaveType'])}>
          <SelectTrigger className="rounded-md"><SelectValue /></SelectTrigger>
          <SelectContent>{TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-600">From *</Label>
          <Input type="date" value={from} onChange={e => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} className="rounded-md" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-600">To *</Label>
          <Input type="date" value={half ? from : to} min={from} disabled={half} onChange={e => setTo(e.target.value)} className="rounded-md" />
        </div>
      </div>
      <div className="flex items-center justify-between text-sm"><span>Half day</span><Switch checked={half} onCheckedChange={setHalf} /></div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600">Reason *</Label>
        <Textarea rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Family function" />
      </div>
      <p className="text-[11px] text-gray-400">Weekly offs and declared holidays in the range are not counted. The leave waits for approval below.</p>
    </Overlay>
  );
};
