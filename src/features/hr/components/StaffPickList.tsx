import React, { useMemo, useState } from 'react';
import type { HrEmployee } from '../types';

type Person = Pick<HrEmployee, 'id' | 'firstName' | 'lastName' | 'employeeCode'>;

const nameOf = (p: Person) => `${p.firstName} ${p.lastName ?? ''}`.trim();

/** Every typed word must appear in the name or staff ID, so "reza fahim" and "0001" both find him. */
export function findStaff<T extends Person>(people: T[], search: string): T[] {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return people
    .filter(p => {
      const text = `${nameOf(p)} ${p.employeeCode}`.toLowerCase();
      return words.every(w => text.includes(w));
    })
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' }));
}

/** Search box with the matching staff listed under it. The list scrolls inside its own box, so it never covers the buttons below. */
export const StaffPickList: React.FC<{
  people: Person[];
  value: string;
  onChange: (id: string) => void;
  emptyText: string;
}> = ({ people, value, onChange, emptyText }) => {
  const [search, setSearch] = useState('');
  const shown = useMemo(() => findStaff(people, search), [people, search]);

  if (people.length === 0) return <p className="text-sm text-gray-500">{emptyText}</p>;

  return (
    <div className="space-y-2">
      <input
        type="search"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Type a name or staff ID"
        aria-label="Find staff"
        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f5fb8] dark:border-gray-700 dark:bg-gray-900"
      />
      <div role="radiogroup" aria-label="Staff" className="max-h-56 overflow-y-auto rounded-md border border-gray-200 dark:border-gray-700">
        {shown.length === 0 && <p className="px-3 py-3 text-sm text-gray-500">Nobody by that name without a reader ID.</p>}
        {shown.map(p => (
          <label
            key={p.id}
            className={`flex cursor-pointer items-center gap-2 border-b border-gray-100 px-3 py-2 text-sm last:border-0 dark:border-gray-800 ${p.id === value
              ? 'bg-blue-50 dark:bg-blue-950/40'
              : 'hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            <input type="radio" name="staff-pick" checked={p.id === value} onChange={() => onChange(p.id)} />
            <span className="min-w-0 flex-1 truncate">{nameOf(p)}</span>
            <span className="shrink-0 text-xs text-gray-500">{p.employeeCode}</span>
          </label>
        ))}
      </div>
    </div>
  );
};
