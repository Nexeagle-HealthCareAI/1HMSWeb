import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Local controls for My practice. Kept here (not in components/ui) because the approved look differs
// from the shared ones: solid indigo selected toggle, indigo-tinted chosen dropdown, only the chosen list option bold.

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-600';

export interface MpOption<T> {
  value: T;
  label: string;
}

/** Few choices, always visible. Selected = solid indigo, white text. */
export function MpToggle<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: Array<MpOption<T>>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex h-12 gap-0.5 rounded-xl bg-brand-50 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-10 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors',
              FOCUS,
              on ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Many choices. `value` is the index into `items`, -1 = the "all" entry.
 * `searchable` turns it into a combo box: type to narrow the list (any part of the name).
 */
export const MpDropdown: React.FC<{
  id: string;
  ariaLabel: string;
  allLabel: string;
  items: string[];
  value: number;
  onChange: (i: number) => void;
  searchable?: boolean;
  searchHint?: string;
  noMatch?: string;
  className?: string;
}> = ({ id, ariaLabel, allLabel, items, value, onChange, searchable, searchHint, noMatch, className }) => {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const low = q.trim().toLowerCase();
    const out: Array<{ i: number; n: string }> = [];
    if (!low) out.push({ i: -1, n: allLabel });
    items.forEach((n, i) => { if (!low || n.toLowerCase().includes(low)) out.push({ i, n }); });
    return out;
  }, [q, items, allLabel]);

  const close = () => { setOpen(false); setQ(''); };
  const pick = (i: number) => { onChange(i); close(); };
  const chosen = value >= 0;
  const face = chosen ? items[value] : allLabel;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) { setOpen(true); setHi(0); } else setHi((h) => Math.min(h + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' && open && list[hi]) { e.preventDefault(); pick(list[hi].i); }
    else if (e.key === 'Escape') { close(); }
  };

  const faceClass = cn(
    'flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm',
    FOCUS,
    'transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground',
    chosen ? 'border-brand-600 bg-brand-50 font-semibold text-slate-900' : 'border-slate-300 bg-white font-normal text-gray-500',
  );

  return (
    <div
      ref={ref}
      className={cn('relative min-w-[140px]', className)}
      onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget as Node)) close(); }}
      onKeyDown={onKey}
    >
      {searchable && open ? (
        <div className={faceClass}>
          <input
            id={id}
            role="combobox"
            aria-expanded
            aria-controls={`${id}-list`}
            aria-label={ariaLabel}
            autoComplete="off"
            autoFocus
            value={q}
            placeholder={searchHint ?? face}
            onChange={(e) => { setQ(e.target.value); setHi(0); }}
            className="w-full min-w-0 bg-transparent outline-none placeholder:text-gray-500"
          />
          <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
        </div>
      ) : (
        <button
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${ariaLabel}: ${face}`}
          onClick={() => { setOpen((o) => !o); setHi(Math.max(0, list.findIndex((x) => x.i === value))); }}
          className={faceClass}
        >
          <span className="truncate">{face}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
        </button>
      )}
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={ariaLabel} className="absolute left-0 top-full z-20 mt-1 max-h-[300px] min-w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {list.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">{noMatch}</li>}
          {list.map((it, ix) => (
            <li
              key={it.i}
              role="option"
              aria-selected={value === it.i}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setHi(ix)}
              onClick={() => pick(it.i)}
              className={cn(
                'flex min-h-9 cursor-pointer items-center rounded-lg px-3 text-sm text-slate-900',
                value === it.i ? 'bg-brand-50 font-semibold' : 'font-normal',
                ix === hi && 'bg-accent text-accent-foreground',
              )}
            >
              {it.n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
