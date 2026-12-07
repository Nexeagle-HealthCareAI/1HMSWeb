// ─── Duty planner dialogs: put someone on duty, manage the hospital's shifts ──
// Rendered as their own overlay at z-[70]/[71] so the app's mobile bottom bar
// (z-[60]) never covers their buttons.

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { addDays, format, startOfWeek } from 'date-fns';
import { X, AlertTriangle, Trash2, Plus, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAssignRoster, useRemoveRoster, useSaveShift, useHospitalShifts } from '../hrApi';
import type { HrDutyRoster, HrEmployee, HrHospitalShift } from '../types';

// Portalled to <body>: inside the page it shares the page's stacking layer, and the mobile bottom
// bar (z-[60], outside that layer) is drawn over it whatever its own z-index.
export const Overlay: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, footer, wide }) => createPortal(
  <div className="fixed inset-0 z-[70] bg-black/40 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
    <div
      className={`relative z-[71] w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-md bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800`}
      onClick={e => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
        <h3 className="text-base font-bold text-gray-900 dark:text-white">{title}</h3>
        <button onClick={onClose} className="h-11 w-11 -mr-2 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">{children}</div>
      {footer && <div className="px-5 py-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">{footer}</div>}
    </div>
  </div>,
  document.body
);

const fmtTime = (s: HrHospitalShift) => `${s.startTime}–${s.endTime}${s.endTime <= s.startTime ? ' (overnight)' : ''}`;

// ─── Assign a duty ──────────────────────────────────────────────────────────

type Repeat = 'day' | 'weekdays' | 'week';

export const AssignDutyDialog: React.FC<{
  hospitalId: string;
  employee: HrEmployee;
  date: Date;
  existing?: HrDutyRoster;
  onClose: () => void;
  onManageShifts: () => void;
}> = ({ hospitalId, employee, date, existing, onClose, onManageShifts }) => {
  const { data: shifts = [] } = useHospitalShifts(hospitalId);
  const active = shifts.filter(s => s.isActive);
  const [shiftId, setShiftId] = useState(existing?.shiftId ?? active[0]?.id ?? '');
  const [repeat, setRepeat] = useState<Repeat>('day');
  const [onCall, setOnCall] = useState(existing?.isOnCall ?? false);
  const assign = useAssignRoster();
  const remove = useRemoveRoster();

  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const dates = repeat === 'day'
    ? [date]
    : Array.from({ length: repeat === 'week' ? 7 : 6 }, (_, i) => addDays(weekStart, i));

  const save = async () => {
    if (!shiftId) { toast.error('Pick a shift.'); return; }
    try {
      const res = await assign.mutateAsync({
        hospitalId, hrEmployeeId: employee.id, hrHospitalShiftId: shiftId,
        dates: dates.map(d => format(d, 'yyyy-MM-dd')), isOnCall: onCall,
      });
      const shiftName = active.find(x => x.id === shiftId)?.shiftName ?? 'the shift';
      const done = `${employee.firstName} ${employee.lastName} is on ${shiftName} for ${dates.length === 1 ? format(dates[0], 'd MMM') : `${dates.length} days`}.`;
      if (res.warnings?.length) toast.warning(done, { description: res.warnings.join('\n') });
      else toast.success(done);
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not put on duty'); }
  };

  const removeDuty = async () => {
    if (!existing) return;
    try {
      await remove.mutateAsync({ hospitalId, rosterId: existing.id });
      toast.success(`${employee.firstName} ${employee.lastName} is off duty on ${format(date, 'd MMM')}.`);
      onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not remove'); }
  };

  const busy = assign.isPending || remove.isPending;
  return (
    <Overlay
      title={`${employee.firstName} ${employee.lastName} · ${format(date, 'EEE d MMM')}`}
      onClose={onClose}
      footer={<>
        {existing && existing.status === 'SCHEDULED' && (
          <Button variant="outline" className="rounded-md text-red-600 border-red-200 hover:bg-red-50" onClick={removeDuty} disabled={busy}>
            <Trash2 className="h-4 w-4 mr-1" /> Remove
          </Button>
        )}
        <Button className="flex-1 rounded-md" onClick={save} disabled={busy || active.length === 0}>
          {assign.isPending ? 'Saving…' : dates.length === 1 ? 'Put on duty' : `Put on duty for ${dates.length} days`}
        </Button>
      </>}
    >
      {existing?.restPeriodViolation && (
        <div className="flex gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {existing.violationMessage || 'Less than the minimum rest before this duty.'}
        </div>
      )}
      {active.length === 0 ? (
        <div className="text-sm text-gray-500 space-y-3">
          <p>This hospital has no shifts yet. Set them up once (e.g. Morning 08:00–14:00, Night 20:00–08:00) and then roster staff on them.</p>
          <Button variant="outline" className="rounded-md" onClick={onManageShifts}><Plus className="h-4 w-4 mr-1" /> Set up shifts</Button>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600">Shift</Label>
            <Select value={shiftId} onValueChange={setShiftId}>
              <SelectTrigger className="rounded-md"><SelectValue placeholder="Pick a shift" /></SelectTrigger>
              <SelectContent>
                {active.map(s => <SelectItem key={s.id} value={s.id}>{s.shiftName} · {fmtTime(s)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600">Apply to</Label>
            <div className="grid grid-cols-3 gap-2">
              {([['day', 'This day'], ['weekdays', 'Mon–Sat'], ['week', 'Whole week']] as const).map(([v, l]) => (
                <button key={v} onClick={() => setRepeat(v)}
                  className={`px-2 py-2 rounded-md text-xs font-semibold border ${repeat === v ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'}`}>
                  {l}
                </button>
              ))}
            </div>
            {repeat !== 'day' && (
              <p className="text-[11px] text-gray-400">{format(dates[0], 'd MMM')} to {format(dates[dates.length - 1], 'd MMM')}. Scheduled duties on these days are replaced; worked ones are kept.</p>
            )}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>On call</span>
            <Switch checked={onCall} onCheckedChange={setOnCall} />
          </div>
          <button className="text-xs font-semibold text-blue-600 hover:underline" onClick={onManageShifts}>Manage shifts</button>
        </>
      )}
    </Overlay>
  );
};

// ─── Manage shifts ──────────────────────────────────────────────────────────

const EMPTY = { shiftCode: '', shiftName: '', startTime: '08:00', endTime: '14:00', gracePeriodMinutes: '15', handoverBufferMinutes: '15', nightAllowanceAmount: '0', calloutFeeAmount: '0' };

export const ShiftManagerDialog: React.FC<{ hospitalId: string; onClose: () => void }> = ({ hospitalId, onClose }) => {
  const { data: shifts = [] } = useHospitalShifts(hospitalId);
  const save = useSaveShift();
  const [editing, setEditing] = useState<string | 'new' | null>(shifts.length === 0 ? 'new' : null);
  const [f, setF] = useState(EMPTY);
  const [isActive, setIsActive] = useState(true);
  const set = (k: keyof typeof EMPTY, v: string) => setF(p => ({ ...p, [k]: v }));

  const startEdit = (s?: HrHospitalShift) => {
    if (s) {
      setF({ shiftCode: s.shiftCode, shiftName: s.shiftName, startTime: s.startTime, endTime: s.endTime,
        gracePeriodMinutes: String(s.gracePeriodMinutes), handoverBufferMinutes: String(s.handoverBufferMinutes),
        nightAllowanceAmount: String(s.nightAllowanceAmount ?? 0), calloutFeeAmount: String((s as HrHospitalShift & { calloutFeeAmount?: number }).calloutFeeAmount ?? 0) });
      setIsActive(s.isActive);
      setEditing(s.id);
    } else { setF(EMPTY); setIsActive(true); setEditing('new'); }
  };

  const submit = async () => {
    try {
      const res = await save.mutateAsync({
        shiftId: editing && editing !== 'new' ? editing : undefined,
        hospitalId, shiftCode: f.shiftCode, shiftName: f.shiftName, startTime: f.startTime, endTime: f.endTime,
        gracePeriodMinutes: Number(f.gracePeriodMinutes || 0), handoverBufferMinutes: Number(f.handoverBufferMinutes || 0),
        nightAllowanceAmount: Number(f.nightAllowanceAmount || 0), calloutFeeAmount: Number(f.calloutFeeAmount || 0), isActive,
      });
      toast.success(res.message || 'Shift saved');
      setEditing(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save the shift'); }
  };

  const field = (k: keyof typeof EMPTY, label: string, type = 'text', hint?: string) => (
    <div className="space-y-1">
      <Label className="text-xs font-semibold text-gray-600">{label}</Label>
      <Input type={type} value={f[k]} onChange={e => set(k, k === 'shiftCode' ? e.target.value.toUpperCase() : e.target.value)} className="rounded-md" />
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  );

  return (
    <Overlay title="Shifts" onClose={onClose} wide
      footer={editing ? <>
        <Button variant="outline" className="rounded-md" onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button>
        <Button className="flex-1 rounded-md" onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save shift'}</Button>
      </> : <Button className="flex-1 rounded-md" onClick={() => startEdit()}><Plus className="h-4 w-4 mr-1" /> New shift</Button>}
    >
      {editing ? (
        <div className="grid grid-cols-2 gap-3">
          {field('shiftCode', 'Code *', 'text', 'A short code for reports, for example MORN')}
          {field('shiftName', 'Name *', 'text', 'e.g. Morning, Night')}
          {field('startTime', 'Starts *', 'time')}
          {field('endTime', 'Ends *', 'time', 'Ending at or before the start means overnight')}
          {field('gracePeriodMinutes', 'Grace for late arrival (min)', 'number')}
          {field('handoverBufferMinutes', 'Handover (min)', 'number')}
          {field('nightAllowanceAmount', 'Night allowance (₹)', 'number')}
          {field('calloutFeeAmount', 'Call-out fee (₹)', 'number')}
          <div className="col-span-2 flex items-center justify-between text-sm"><span>In use</span><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
        </div>
      ) : shifts.length === 0 ? (
        <p className="text-sm text-gray-500">No shifts yet.</p>
      ) : (
        <div className="space-y-2">
          {shifts.map(s => (
            <div key={s.id} className={`flex items-center justify-between p-3 rounded-md border ${s.isActive ? 'border-gray-200 dark:border-gray-800' : 'border-dashed border-gray-200 dark:border-gray-800 opacity-60'}`}>
              <div>
                <div className="text-sm font-semibold text-gray-900 dark:text-white">{s.shiftName}</div>
                <div className="text-xs text-gray-500">{fmtTime(s)} · grace {s.gracePeriodMinutes} min{s.nightAllowanceAmount > 0 ? ` · night ₹${s.nightAllowanceAmount}` : ''}{s.isActive ? '' : ' · not in use'}</div>
              </div>
              <button className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30" onClick={() => startEdit(s)} aria-label={`Edit ${s.shiftName}`}>
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Overlay>
  );
};
