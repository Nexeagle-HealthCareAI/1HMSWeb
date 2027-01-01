// Plain building blocks shared by the 1HR Suite pages, so every page reads the same way:
// a title, one line saying what the page is for, then the work itself.

import React from 'react';
import { format } from 'date-fns';

export const BLUE = '#0f5fb8';

export function PageHead({ title, objective, actions }: { title: string; objective: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">{objective}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Filter buttons that carry their own counts, in place of a row of number cards. */
export function Filters<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { id: NoInfer<T>; label: string; count?: number }[];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(o => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={`rounded-md border px-3 py-1.5 text-sm ${on
              ? 'border-[#0f5fb8] bg-[#0f5fb8] text-white'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200'}`}
          >
            {o.label}{o.count !== undefined && <span className={on ? 'text-blue-100' : 'text-gray-500'}> {o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-[#0f5fb8] dark:border-gray-700 dark:bg-gray-900 sm:w-60"
    />
  );
}

/** White box with a grey border that holds a list. */
export function Box({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-md border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">{children}</div>;
}

export function Row({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-2 border-b border-gray-100 px-4 py-3 last:border-0 dark:border-gray-800 sm:flex-row sm:items-center ${className}`}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-sm text-gray-500 dark:text-gray-400">{children}</p>;
}

export function Button({ kind = 'plain', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'plain' | 'primary' | 'danger' }) {
  const look = kind === 'primary'
    ? 'border-[#0f5fb8] bg-[#0f5fb8] text-white hover:bg-[#0c4f99]'
    : kind === 'danger'
      ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
      : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100';
  return <button {...props} className={`rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${look} ${props.className ?? ''}`} />;
}

/** "9 Dec", with the year only when it isn't this year. */
export function day(value: string | Date | null | undefined) {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value.length <= 10 ? `${value}T00:00:00` : value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return format(d, d.getFullYear() === new Date().getFullYear() ? 'd MMM' : 'd MMM yyyy');
}

export function range(start: string, end: string) {
  const a = String(start).slice(0, 10), b = String(end).slice(0, 10);
  return a === b ? day(a) : `${day(a)} to ${day(b)}`;
}

export const LEAVE_NAMES: Record<string, string> = {
  CASUAL: 'Casual', SICK: 'Sick', EARNED: 'Earned', MATERNITY: 'Maternity', PATERNITY: 'Paternity',
  COMPENSATORY: 'Comp off', COMP_OFF: 'Comp off', CME: 'CME', UNPAID: 'Unpaid', LOP: 'Unpaid', BEREAVEMENT: 'Bereavement', STUDY: 'Study',
};
export const leaveName = (t: string) => LEAVE_NAMES[t] ?? t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ');
