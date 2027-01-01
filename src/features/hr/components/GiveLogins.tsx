import React, { useState } from 'react';
import { toast } from 'sonner';
import { useGiveStaffLogins } from '../selfServiceApi';
import { indianMobile, signInSteps } from '../staffLogins';
import type { HrEmployee } from '../types';
import { Box, Button } from './HrUi';
import { Overlay } from './RosterDialogs';

/** Says how many staff cannot sign in, and gives them a login for their own leave and attendance. */
export const GiveLogins: React.FC<{ hospitalId: string; employees: HrEmployee[] }> = ({ hospitalId, employees }) => {
  const without = employees.filter(e => e.hasLogin === false && e.isActive && e.status !== 'EXITED');
  const [open, setOpen] = useState(false);
  if (without.length === 0 && !open) return null;
  return (
    <>
      {without.length > 0 && (
        <Box>
          <div className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm">
            <span><span className="font-semibold">{without.length === 1 ? '1 person on this list cannot sign in to 1HMS.' : `${without.length} staff on this list cannot sign in to 1HMS.`}</span> HR has to enter leave for them.</span>
            <button type="button" onClick={() => setOpen(true)} className="h-11 font-semibold text-[#0f5fb8] underline">Give them a login</button>
          </div>
        </Box>
      )}
      {open && <GiveLoginsDialog hospitalId={hospitalId} staff={without} onClose={() => setOpen(false)} />}
    </>
  );
};

const GiveLoginsDialog: React.FC<{ hospitalId: string; staff: HrEmployee[]; onClose: () => void }> = ({ hospitalId, staff: now, onClose }) => {
  const give = useGiveStaffLogins(hospitalId);
  // The list shrinks as logins are made; keep the one the dialog opened with.
  const [staff] = useState(() => [...now].sort((a, b) => a.firstName.localeCompare(b.firstName)));
  const [off, setOff] = useState<Set<string>>(new Set());
  const chosen = staff.filter(s => indianMobile(s.contactNumber) && !off.has(s.id));
  const results = give.data?.results;
  const made = results?.filter(r => r.done) ?? [];
  const failed = results?.filter(r => !r.done) ?? [];
  const steps = signInSteps(window.location.origin);

  const copy = async () => {
    try { await navigator.clipboard.writeText(steps); toast.success('Copied'); } catch { toast.error('Could not copy. Select the text and copy it.'); }
  };

  if (results) return (
    <Overlay title={made.length === 1 ? '1 person can now sign in' : `${made.length} staff can now sign in`} onClose={onClose} footer={<Button kind="primary" className="ml-auto h-11" onClick={onClose}>Done</Button>}>
      {made.length > 0 && (
        <>
          <p className="text-sm text-gray-700 dark:text-gray-300">1HMS has not messaged them. Send them these steps:</p>
          <p className="whitespace-pre-line rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white">{steps}</p>
          <Button className="h-11" onClick={copy}>Copy the steps</Button>
        </>
      )}
      {failed.length > 0 && (
        <div className="space-y-1 text-sm">
          <p className="font-semibold text-amber-800 dark:text-amber-300">{failed.length === 1 ? '1 login was not made:' : `${failed.length} logins were not made:`}</p>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {failed.map(f => <li key={f.employeeId} className="py-2"><span className="font-medium text-gray-900 dark:text-white">{f.name}</span><span className="block text-gray-600 dark:text-gray-400">{f.problem}</span></li>)}
          </ul>
        </div>
      )}
    </Overlay>
  );

  return (
    <Overlay
      title="Give staff a login"
      onClose={onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button className="h-11" onClick={onClose}>Cancel</Button>
          <Button kind="primary" className="h-11" disabled={chosen.length === 0 || give.isPending} onClick={() => give.mutate(chosen.map(c => c.id))}>
            {give.isPending ? 'Making logins…' : chosen.length === 1 ? 'Give 1 login' : `Give ${chosen.length} logins`}
          </Button>
        </div>
      }
    >
      <p className="text-sm text-gray-700 dark:text-gray-300">
        They sign in with this mobile number and can only see their own leave and attendance, and team chat. No patient records. Each person sets their own password with a code sent to their WhatsApp.
      </p>
      {give.error && <p role="alert" className="text-sm text-red-700">{give.error.message}</p>}
      <ul className="divide-y divide-gray-100 border-y border-gray-100 dark:divide-gray-800 dark:border-gray-800">
        {staff.map(s => {
          const mobile = indianMobile(s.contactNumber);
          return (
            <li key={s.id}>
              <label className="flex min-h-[48px] items-center gap-3 py-2 text-sm">
                <input type="checkbox" className="h-5 w-5 flex-none" disabled={!mobile || give.isPending} checked={!!mobile && !off.has(s.id)}
                  onChange={e => setOff(o => { const n = new Set(o); if (e.target.checked) n.delete(s.id); else n.add(s.id); return n; })} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-gray-900 dark:text-white">{s.firstName} {s.lastName}</span>
                  <span className="block text-gray-600 dark:text-gray-400">{s.designation}</span>
                </span>
                <span className={`text-right tabular-nums ${mobile ? 'text-gray-700 dark:text-gray-300' : 'text-red-700 dark:text-red-300'}`}>
                  {mobile || <>{s.contactNumber || 'No number'}<span className="block">Correct the number first</span></>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </Overlay>
  );
};
