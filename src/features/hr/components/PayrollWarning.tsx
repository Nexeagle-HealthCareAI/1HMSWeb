import React, { useState } from 'react';
import { countDays, lines, type PayrollCheck } from '../payrollCheck';
import { Button } from './HrUi';
import { Overlay } from './RosterDialogs';

interface Props {
  monthName: string; // "December"
  /** Missing when the check itself failed. */
  check?: PayrollCheck;
  onClose: () => void;
  onApprove: () => void;
  onRetry: () => void;
  onWorkOutAgain: () => void;
  /** Opens attendance; missing when this person cannot open it. */
  onFix?: (view: 'fix' | 'day') => void;
}

const SHOWN = 5;

const List: React.FC<{ title: string; note: string; rows: { key: string; name: string; text: string }[] }> = ({ title, note, rows }) => {
  const [all, setAll] = useState(false);
  return (
    <section className="space-y-2">
      <p className="text-sm text-gray-700 dark:text-gray-300"><span className="font-semibold text-amber-800 dark:text-amber-300">{title}</span> {note}</p>
      <ul className="divide-y divide-gray-100 border-y border-gray-100 text-sm dark:divide-gray-800 dark:border-gray-800">
        {(all ? rows : rows.slice(0, SHOWN)).map(r => (
          <li key={r.key} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span className="font-medium text-gray-900 dark:text-white">{r.name}</span>
            <span className="tabular-nums text-gray-600 dark:text-gray-400">{r.text}</span>
          </li>
        ))}
      </ul>
      {!all && rows.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="h-11 text-sm font-semibold text-[#0f5fb8] underline">Show all {rows.length}</button>
      )}
    </section>
  );
};

/** Shown between "Approve" and payment when attendance is not settled. It warns; HR still decides. */
export const PayrollWarning: React.FC<Props> = ({ monthName, check, onClose, onApprove, onRetry, onWorkOutAgain, onFix }) => {
  const main = 'h-11';
  const approve = <Button className={main} onClick={onApprove}>Approve anyway</Button>;
  const frame = (body: React.ReactNode, primary?: React.ReactNode) => (
    <Overlay
      title={`Approve ${monthName} payroll?`}
      onClose={onClose}
      footer={<div className="flex w-full flex-wrap justify-end gap-2">{approve}{primary}</div>}
    >
      {body}
    </Overlay>
  );
  const text = 'text-sm text-gray-700 dark:text-gray-300';

  if (!check) return frame(
    <p className={text}>Attendance could not be checked, so days with a missing punch may be in this payroll.</p>,
    <Button kind="primary" className={main} onClick={onRetry}>Check again</Button>,
  );

  if (check.outOfDate) return frame(
    <p className={text}><span className="font-semibold text-amber-800 dark:text-amber-300">Attendance changed after this payroll was worked out.</span> The pay shown is from before the change. Work it out again to use the new days.</p>,
    <Button kind="primary" className={main} onClick={onWorkOutAgain}>Work it out again</Button>,
  );

  const out = check.noPunchOut.length, unpaid = countDays(check.unpaid), staff = check.notRecorded.length;
  const listed = out + unpaid > 0;
  return frame(
    <>
      {!check.monthOver && (
        <p className={text}><span className="font-semibold text-amber-800 dark:text-amber-300">{monthName} is not over.</span> Days still to come are unpaid in this payroll, except weekly offs and holidays.</p>
      )}
      {out > 0 && (
        <List
          title={out === 1 ? '1 day has no punch out.' : `${out} days have no punch out.`}
          note={out === 1 ? 'It will be paid as a full day.' : 'They will be paid as full days.'}
          rows={check.noPunchOut.map(d => ({ key: d.employeeId + d.date, name: d.name, text: lines.noPunchOut(d) }))}
        />
      )}
      {unpaid > 0 && (
        <List
          title={unpaid === 1 ? '1 day has no punch and no leave.' : `${unpaid} days have no punch and no leave.`}
          note={`${unpaid === 1 ? 'It is' : 'They are'} unpaid unless you enter leave or mark the person present.`}
          rows={check.unpaid.map(s => ({ key: s.employeeId, name: s.name, text: lines.unpaid(s) }))}
        />
      )}
      {staff > 0 && (
        <List
          title={staff === 1 ? '1 person has no attendance for days they may have worked.' : `${staff} staff have no attendance for days they may have worked.`}
          note="Their reader ID may not have been linked yet. These days are unpaid."
          rows={check.notRecorded.map(s => ({ key: s.employeeId, name: s.name, text: lines.notRecorded(s, check) }))}
        />
      )}
      {(listed || staff > 0) && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {onFix ? 'After fixing attendance, work out the payroll again.' : 'Ask the person who corrects attendance to fix these, then work out the payroll again.'}
        </p>
      )}
    </>,
    onFix && (listed || staff > 0)
      ? <Button kind="primary" className={main} onClick={() => onFix(listed ? 'fix' : 'day')}>{listed ? 'Fix them first' : 'Open attendance'}</Button>
      : <Button kind="primary" className={main} onClick={onClose}>Not yet</Button>,
  );
};
