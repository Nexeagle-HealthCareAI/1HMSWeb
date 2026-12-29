import React from 'react';
import { AlertTriangle, CalendarDays, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';

// Visual style copied from the Appointments page table (/appointment-dashboard).
// Look only: no columns, data or logic live here. Used by the Past and Upcoming tabs on Doc Board.

const CARD =
  'relative overflow-x-auto rounded-2xl border border-white/60 bg-slate-50 shadow-xl shadow-brand-900/5 dark:border-zinc-800/60 dark:bg-zinc-950';

/**
 * Card around the table or the small-screen list. Use className for responsive visibility (e.g. `hidden md:block`).
 * The Appointments page gets its colour from a brand gradient behind a 60% white glass card; Doc Board has a plain
 * page background, so the gradient is painted inside the card here to look the same.
 */
export const DocBoardTableCard: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={cn(CARD, className)} {...props}>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-brand-100/40 via-slate-50 to-slate-50 dark:from-brand-900/20 dark:via-zinc-950 dark:to-zinc-950"
    />
    <div className="relative bg-white/60 backdrop-blur-xl dark:bg-zinc-900/60">
      {/* Same thin strip as the Appointments card (it is empty there too when there is one page). */}
      <div
        aria-hidden="true"
        className="h-5 border-b border-brand-100/50 bg-gradient-to-r from-brand-50/30 to-transparent dark:border-zinc-800/50 dark:from-brand-900/10"
      />
      {children}
    </div>
  </div>
);

export const DOCBOARD_TABLE_CLASS = 'min-w-[700px] border-collapse text-xs md:min-w-full md:text-sm';
export const DOCBOARD_HEADER_ROW_CLASS =
  'border-y border-slate-200 bg-slate-50 hover:bg-slate-50 dark:border-zinc-700/50 dark:bg-zinc-800/50 dark:hover:bg-zinc-800/50';
export const DOCBOARD_BODY_ROW_CLASS =
  'group relative h-10 border-b border-brand-50 text-xs transition-all hover:bg-brand-50/50 hover:shadow-[inset_0_0_15px_rgba(59,130,246,0.1)] md:text-sm dark:border-zinc-800/50 dark:hover:bg-brand-900/20';
export const DOCBOARD_CELL_CLASS = 'px-1.5 py-1';
/** One visit/appointment card on small screens, inside DocBoardTableCard. */
export const DOCBOARD_MOBILE_ITEM_CLASS =
  'space-y-3 overflow-hidden rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm sm:p-4 dark:border-zinc-800/80 dark:bg-zinc-900/80';
/** Holds the mobile items inside DocBoardTableCard. */
export const DOCBOARD_MOBILE_LIST_CLASS = 'flex flex-col gap-3 px-2 pb-3 pt-2';

// ---- Cell content styles, copied from the Appointments table (look only) ----
/** Wrap the patient name/sub-line: name xs bold slate-800 (brand on row hover), sub-line 10px medium slate-500. */
export const DOCBOARD_PATIENT_TEXT_CLASS =
  '[&>div>div:first-child]:text-xs [&>div>div:first-child]:font-bold [&>div>div:first-child]:text-slate-800 dark:[&>div>div:first-child]:text-slate-200 [&>div>div:first-child]:transition-colors group-hover:[&>div>div:first-child]:text-brand-600 [&>div>div:last-child]:text-[10px] [&>div>div:last-child]:font-medium [&>div>div:last-child]:leading-tight [&>div>div:last-child]:text-slate-500 dark:[&>div>div:last-child]:text-slate-400';
export const DOCBOARD_AVATAR_CLASS =
  'h-8 w-8 border border-white bg-gradient-to-br from-brand-100 to-brand-200 shadow-sm dark:border-zinc-700 dark:from-brand-900 dark:to-brand-800';
export const DOCBOARD_AVATAR_TEXT_CLASS = 'bg-transparent text-xs font-bold text-brand-700 dark:text-brand-300';
/** Date text: bold slate-800 xs. */
export const DOCBOARD_DATE_CLASS = 'text-xs font-bold text-slate-800 dark:text-slate-200';
/** Status badges: 10px bold, px-2 py-0.5, shadow-sm. Put on the div that holds the badges. */
export const DOCBOARD_BADGE_GROUP_CLASS =
  'flex flex-wrap items-center gap-1 [&>div]:px-2 [&>div]:py-0.5 [&>div]:text-[10px] [&>div]:font-bold [&>div]:shadow-sm';
/** Case badge: brand-50 fill, brand-700 text, brand-200 border, 10px bold. Wrap the existing badge. */
export const DOCBOARD_CASE_WRAP_CLASS =
  'inline-flex [&>div]:border-brand-200 [&>div]:bg-brand-50 [&>div]:px-2 [&>div]:py-0.5 [&>div]:text-[10px] [&>div]:font-bold [&>div]:text-brand-700 [&>div]:shadow-sm dark:[&>div]:border-brand-800/50 dark:[&>div]:bg-brand-900/30 dark:[&>div]:text-brand-300';
/** Print button: small, bold, emerald, gradient on hover. */
export const DOCBOARD_PRINT_BTN_CLASS =
  'h-7 px-2.5 text-xs font-bold text-emerald-600 border-emerald-200 shadow-sm transition-all duration-300 hover:scale-105 hover:border-emerald-300 hover:bg-gradient-to-r hover:from-emerald-50 hover:to-green-50 hover:text-emerald-600 hover:shadow-md dark:border-emerald-800/50 dark:hover:border-emerald-700 dark:hover:from-emerald-900/20 dark:hover:to-green-900/20';
export const DOCBOARD_PRINT_ICON_CLASS = 'mr-1.5 h-3 w-3 opacity-80';
/** Round kebab button. */
export const DOCBOARD_KEBAB_BTN_CLASS =
  'h-7 w-7 rounded-full border-slate-200 p-0 text-slate-500 shadow-sm transition-all duration-300 hover:scale-105 hover:border-brand-300 hover:bg-gradient-to-br hover:from-brand-50 hover:to-brand-100 hover:text-brand-600 hover:shadow-md dark:border-slate-800 dark:hover:border-brand-700 dark:hover:from-brand-900/30 dark:hover:to-brand-900/20';
export const DOCBOARD_KEBAB_ICON_CLASS = 'h-3.5 w-3.5';
/** Dropdown menu and its items. */
export const DOCBOARD_MENU_CLASS =
  'w-52 rounded-xl border-slate-200/80 p-1.5 shadow-xl shadow-slate-900/10 backdrop-blur-sm dark:border-slate-800 dark:shadow-black/40';
const ITEM = 'cursor-pointer gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors';
export const DOCBOARD_MENU_ITEM_BRAND_CLASS = `${ITEM} text-brand-600 focus:bg-brand-50 focus:text-brand-700 dark:text-brand-400 dark:focus:bg-brand-900/20`;
export const DOCBOARD_MENU_ITEM_SLATE_CLASS = `${ITEM} text-slate-600 focus:bg-slate-100 focus:text-slate-800 dark:text-slate-300 dark:focus:bg-slate-800`;
export const DOCBOARD_MENU_ITEM_DANGER_CLASS = `${ITEM} text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-900/20`;

/** Header cell: uppercase, bold, small, wide tracking. */
export const DocBoardTableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <TableHead
      ref={ref}
      className={cn(
        'h-auto whitespace-nowrap px-3 py-3.5 text-[11px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300',
        className,
      )}
      {...props}
    />
  ),
);
DocBoardTableHead.displayName = 'DocBoardTableHead';

export type DocBoardEmptyIcon = 'calendar' | 'search' | 'error' | 'loading';

interface EmptyProps {
  title: string;
  icon?: DocBoardEmptyIcon;
  action?: { label: string; run: () => void } | null;
}

/** Icon circle, bold title, then the existing button. Calendar for empty dates, magnifier for search, warning for error, spinner for loading. */
export const DocBoardEmptyState: React.FC<EmptyProps> = ({ title, icon = 'calendar', action }) => {
  const Icon = icon === 'search' ? Search : icon === 'error' ? AlertTriangle : icon === 'loading' ? Loader2 : CalendarDays;
  const isError = icon === 'error';
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-full shadow-inner',
          isError ? 'bg-red-50 dark:bg-red-900/30' : 'bg-brand-50 dark:bg-brand-900/30',
        )}
      >
        <Icon
          className={cn(
            'h-6 w-6',
            isError ? 'text-red-400 dark:text-red-500' : 'text-brand-400 dark:text-brand-500',
            icon === 'loading' && 'animate-spin',
          )}
        />
      </div>
      <p className="text-sm font-bold tracking-wide text-brand-900 dark:text-white">{title}</p>
      {action && (
        <Button variant="outline" size="sm" onClick={action.run}>
          {action.label}
        </Button>
      )}
    </div>
  );
};
