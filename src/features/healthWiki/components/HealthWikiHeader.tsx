import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The Health Wiki pages' frame, in the same plain look as the 1HR Suite: a title, one line saying what the page is for,
 * the actions on the right, then the work. No banner, no gradient.
 */
export function HealthWikiPage({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-5xl space-y-4 px-3 pb-28 pt-2 sm:px-4 sm:pb-6 lg:px-6', className)}>{children}</div>;
}

export const headerPrimaryBtn =
  'inline-flex h-9 items-center justify-center rounded-md border border-[#0f5fb8] bg-[#0f5fb8] px-3 text-sm font-medium text-white hover:bg-[#0c4f99] disabled:pointer-events-none disabled:opacity-50';
export const headerGhostBtn =
  'inline-flex h-9 items-center justify-center rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';

interface HeaderProps {
  /** Kept for callers; the plain header shows no icon. */
  icon?: LucideIcon;
  title: string;
  subtitle?: React.ReactNode;
  back?: { label: string; onClick: () => void };
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export function HealthWikiHeader({ title, subtitle, back, actions, children }: HeaderProps) {
  return (
    <div className="space-y-3">
      {back && (
        <button type="button" onClick={back.onClick} className="text-sm text-[#0f5fb8] hover:underline">
          ← {back.label}
        </button>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-zinc-50">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-gray-600 dark:text-zinc-400">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export interface CapsuleTab {
  key: string;
  label: string;
  sub?: string;
  count: number;
}

/** Plain filter buttons, each with its count. */
export function HealthWikiTabs({ tabs, active, onChange, label }: { tabs: CapsuleTab[]; active: string; onChange: (key: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1">
      {tabs.map((t) => {
        const on = active === t.key;
        return (
          <button
            key={t.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.key)}
            className={cn(
              'rounded-md border px-3 py-1.5 text-sm',
              on ? 'border-[#0f5fb8] bg-[#0f5fb8] text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
            )}
          >
            {t.label}<span className={on ? 'text-blue-100' : 'text-gray-500'}> {t.count}</span>
          </button>
        );
      })}
    </div>
  );
}
