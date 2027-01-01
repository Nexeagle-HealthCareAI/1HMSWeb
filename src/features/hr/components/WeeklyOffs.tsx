import React, { useState } from 'react';
import { toast } from 'sonner';
import { DAY_NAMES, useSetWeeklyOff, useWeeklyOffs, type DayCode } from '../attendanceApi';
import { SearchBox } from './HrUi';
import { Overlay } from './RosterDialogs';

const hospitalWords = (days: DayCode[]) => (days.length === 0 ? 'no weekly off' : days.map(d => DAY_NAMES[d]).join(', '));

/** Saves as soon as a day is picked. */
export const WeeklyOffSelect: React.FC<{ hospitalId: string; employeeId: string; name: string; day?: DayCode | null; hospitalDays: DayCode[] }> = ({ hospitalId, employeeId, name, day, hospitalDays }) => {
  const save = useSetWeeklyOff(hospitalId);
  return (
    <select
      aria-label={`Weekly off for ${name}`}
      value={(save.isPending ? save.variables?.day : day) ?? ''}
      disabled={save.isPending}
      onChange={e => save.mutate({ employeeId, day: (e.target.value || null) as DayCode | null }, {
        onSuccess: () => toast.success(`Weekly off saved for ${name}`),
        onError: err => toast.error(err.message || 'The weekly off could not be saved. Try again.'),
      })}
      className="h-11 rounded-md border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900"
    >
      <option value="">Same as hospital ({hospitalWords(hospitalDays)})</option>
      {(Object.keys(DAY_NAMES) as DayCode[]).map(d => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
    </select>
  );
};

/** Everyone's weekly off on one list, so HR can set them all in one go. */
export const WeeklyOffsDialog: React.FC<{ hospitalId: string; onClose: () => void }> = ({ hospitalId, onClose }) => {
  const { data, isLoading, isError } = useWeeklyOffs(hospitalId);
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const shown = (data?.staff ?? []).filter(s => !q || `${s.name} ${s.employeeCode} ${s.designation}`.toLowerCase().includes(q));

  return (
    <Overlay title="Weekly offs" onClose={onClose} wide>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Used for anyone who is not on the duty plan that week. Payroll and leave count the same day. Each choice is saved straight away.
      </p>
      <SearchBox value={search} onChange={setSearch} placeholder="Find a name or role" />
      {isLoading && <p className="text-sm text-gray-500">Loading staff…</p>}
      {isError && <p className="text-sm text-red-700">The list could not be loaded. Close this and try again.</p>}
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {shown.map(s => (
          <li key={s.employeeId} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-medium text-gray-900 dark:text-white">{s.name}</div>
              <div className="text-sm text-gray-500">{s.designation}</div>
            </div>
            <WeeklyOffSelect hospitalId={hospitalId} employeeId={s.employeeId} name={s.name} day={s.day} hospitalDays={data!.hospitalDays} />
          </li>
        ))}
      </ul>
      {data && shown.length === 0 && <p className="text-sm text-gray-500">Nobody by that name.</p>}
    </Overlay>
  );
};

/** One person's weekly off, on their staff record. */
export const WeeklyOffRow: React.FC<{ hospitalId: string; employeeId: string; canChange: boolean }> = ({ hospitalId, employeeId, canChange }) => {
  const { data } = useWeeklyOffs(hospitalId);
  const mine = data?.staff.find(s => s.employeeId === employeeId);
  if (!data || !mine) return null;
  if (!canChange) return <>{mine.day ? DAY_NAMES[mine.day] : `${hospitalWords(data.hospitalDays)} (hospital)`}</>;
  return <WeeklyOffSelect hospitalId={hospitalId} employeeId={employeeId} name={mine.name} day={mine.day} hospitalDays={data.hospitalDays} />;
};
