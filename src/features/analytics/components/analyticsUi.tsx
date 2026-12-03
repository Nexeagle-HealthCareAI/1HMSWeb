import React from 'react';
import { cn } from '@/lib/utils';
import type { RiskBand } from '../services/analyticsBoardApi';

/** Colours carry meaning only together with a word (High, Medium…), never alone. */
export const bandStyle: Record<RiskBand, { text: string; dot: string; bg: string }> = {
    High: { text: 'text-red-700 dark:text-red-400', dot: 'bg-red-600', bg: 'bg-red-50 dark:bg-red-950/40' },
    Medium: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/40' },
    'Low–medium': { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
    Low: { text: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-400', bg: 'bg-slate-50 dark:bg-slate-900' },
};

export const BandPill: React.FC<{ band: RiskBand; className?: string }> = ({ band, className }) => {
    const s = bandStyle[band] ?? bandStyle.Low;
    return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-2 py-0.5', s.text, s.bg, className)}>
            <span className={cn('h-2 w-2 rounded-full', s.dot)} aria-hidden="true" />
            {band}
        </span>
    );
};

export const Panel: React.FC<{ title: string; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string; children: React.ReactNode }> = ({ title, subtitle, action, className, children }) => (
    <section className={cn('rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 md:p-5 flex flex-col gap-3 min-w-0', className)}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h2>
                {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
            {action}
        </div>
        {children}
    </section>
);

/** A small line of values, newest on the right. */
export const Sparkline: React.FC<{ values: number[]; max?: number; className?: string; label: string; stroke?: string }> = ({ values, max, className, label, stroke = 'currentColor' }) => {
    if (values.length === 0) return <span className="text-xs text-slate-400">no readings</span>;
    const top = Math.max(max ?? 0, ...values, 1);
    const pts = values.length === 1
        ? `0,${24 - (values[0] / top) * 22} 90,${24 - (values[0] / top) * 22}`
        : values.map((v, i) => `${((i * 90) / (values.length - 1)).toFixed(1)},${(24 - (v / top) * 22).toFixed(1)}`).join(' ');
    return (
        <svg width="90" height="26" viewBox="0 0 90 26" role="img" aria-label={label} className={className}>
            <polyline points={pts} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
    );
};

export const fmtInt = (n: number | null | undefined) => (n == null ? '—' : Math.round(n).toLocaleString('en-IN'));

export const fmtTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const fmtClock = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';

/** A time of day when it is today, otherwise the date too ("04 Jul, 11:36 am"), so an old
 *  reading never passes for a recent one. */
export const fmtWhen = (iso: string | null | undefined, now: Date = new Date()) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toDateString() === now.toDateString() ? fmtClock(iso) : fmtTime(iso);
};

/** "+12%" / "−4 pt" with colour by whether the change is good news. */
export const Change: React.FC<{ value: number | null | undefined; unit?: 'percent' | 'points' | 'count' | 'days'; higherIsBetter?: boolean; className?: string }> = ({ value, unit = 'percent', higherIsBetter = true, className }) => {
    if (value == null) return null;
    const good = value === 0 ? null : (value > 0) === higherIsBetter;
    const sign = value > 0 ? '+' : value < 0 ? '−' : '';
    return (
        <span className={cn('text-xs font-semibold', good === null ? 'text-slate-500' : good ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400', className)}>
            {sign}{Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })}{unit === 'points' ? ' pt' : unit === 'count' ? '' : unit === 'days' ? ' d' : '%'}
        </span>
    );
};

export const DecisionSupportPill: React.FC = () => (
    <span className="text-xs font-semibold text-amber-800 bg-amber-100 dark:bg-amber-900/40 dark:text-amber-200 rounded-full px-3 py-1.5 whitespace-nowrap">
        Decision support · confirm clinically
    </span>
);

export const LoadingBlock: React.FC<{ label: string }> = ({ label }) => (
    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">{label}</div>
);

export const ErrorBlock: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
    <div className="rounded-2xl border border-red-200 bg-red-50 dark:bg-red-950/30 p-6 text-sm text-red-800 dark:text-red-300 flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        {onRetry && <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>}
    </div>
);
