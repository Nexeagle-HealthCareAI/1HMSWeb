import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { cleanName } from './practice';
import { FIELD_CLASS } from './mobileForm';

export interface TypeaheadOption {
  value: string;
  label: string;
}

/** Names that start with the typed text first, then names that contain it. */
export const filterOptions = (options: TypeaheadOption[], search: string): TypeaheadOption[] => {
  const term = cleanName(search).toLowerCase();
  if (!term) return options;
  const starts = options.filter(o => o.label.toLowerCase().startsWith(term));
  const contains = options.filter(o => !o.label.toLowerCase().startsWith(term) && o.label.toLowerCase().includes(term));
  return [...starts, ...contains];
};

interface TypeaheadProps {
  id: string;
  value: string;
  onChange: (text: string) => void;
  options: TypeaheadOption[];
  onPick: (option: TypeaheadOption) => void;
  /** Enter with no row highlighted: the typed text is taken as it is. */
  onEnterText?: (text: string) => void;
  /** The person left the box. */
  onLeave?: () => void;
  placeholder: string;
  disabled?: boolean;
  maxLength?: number;
  /** Shows a clear button while there is text. */
  clearLabel?: string;
  onClear?: () => void;
  'aria-describedby'?: string;
}

/**
 * One text box with a list under it, as the booking screen's city box works: type to narrow the list, click a row or press Enter to
 * choose it. Anything else typed stays as it is; the screen says so under the box.
 */
export const Typeahead: React.FC<TypeaheadProps> = ({
  id, value, onChange, options, onPick, onEnterText, onLeave, placeholder, disabled, maxLength, clearLabel, onClear, ...rest
}) => {
  const listId = `${useId()}-list`;
  const [open, setOpen] = useState(false);
  // Until the person types, the whole list is shown, even when the box already holds a chosen name.
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = useMemo(() => (typing ? filterOptions(options, value) : options), [options, value, typing]);
  const showList = open && shown.length > 0 && !disabled;
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => { if (active >= shown.length) setActive(-1); }, [shown.length, active]);

  const pick = (option: TypeaheadOption) => {
    onPick(option);
    setOpen(false);
    setTyping(false);
    setActive(-1);
  };

  return (
    <div ref={wrapper} className="relative">
      <Input
        id={id}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={rest['aria-describedby']}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        className={cn(FIELD_CLASS, !!clearLabel && value && 'pr-10')}
        onFocus={() => setOpen(true)}
        onBlur={() => { setOpen(false); setTyping(false); setActive(-1); onLeave?.(); }}
        onChange={e => { onChange(e.target.value); setTyping(true); setOpen(true); setActive(-1); }}
        onKeyDown={e => {
          if (e.key === 'Escape') { setOpen(false); return; }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            if (shown.length) setActive(a => (a + 1) % shown.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (shown.length) setActive(a => (a <= 0 ? shown.length - 1 : a - 1));
          } else if (e.key === 'Enter') {
            // Enter must not submit the sign-up form from inside this box.
            e.preventDefault();
            if (showList && active >= 0) pick(shown[active]);
            else if (onEnterText && cleanName(value)) { onEnterText(cleanName(value)); setOpen(false); setTyping(false); }
          }
        }}
      />
      {clearLabel && value && !disabled && (
        <button
          type="button"
          aria-label={clearLabel}
          // Mouse down, so the box does not lose focus first and close the list.
          onMouseDown={e => { e.preventDefault(); onClear?.(); onChange(''); setTyping(false); }}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {shown.map((option, i) => (
            <li
              key={option.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={e => { e.preventDefault(); pick(option); }}
              onMouseEnter={() => setActive(i)}
              className={cn('cursor-pointer rounded-lg px-3 py-2 text-sm font-medium', i === active && 'bg-primary text-primary-foreground')}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
