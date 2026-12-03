import React from 'react';
import { Hotel, LayoutGrid, UserPlus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSubscriptionReadOnly } from '@/features/subscription/hooks/useSubscriptionReadOnly';

export type IpdTab = 'roster' | 'bedboard' | 'referred' | 'kpis' | 'cssd';

const TABS: { key: IpdTab; label: string; short: string; icon: React.ElementType }[] = [
    { key: 'roster', label: 'Live roster', short: 'Roster', icon: Hotel },
    { key: 'bedboard', label: 'Bed board', short: 'Beds', icon: LayoutGrid },
    { key: 'referred', label: 'Referred admissions', short: 'Referred', icon: UserPlus },
];
// KPIs and CSSD are not shown as tabs for now. Their screens and routes ('kpis' / 'cssd' in IpdTab)
// are kept, so bringing a tab back is one line here.

interface Props {
    active: IpdTab;
    subtitle: string;
    /** Switches screen. Tabs are hidden when this is not given (a screen opened on its own). */
    onNavigate?: (tab: IpdTab) => void;
    /** Shows the Admit Patient button when given. */
    onAdmit?: () => void;
    /** Small counts shown on a tab, e.g. pending referrals. */
    badges?: Partial<Record<IpdTab, number>>;
    /** Extra controls on the right of the title row (refresh, live marker). */
    actions?: React.ReactNode;
}

/**
 * The one header shared by the IPD list screens — roster, bed board and referred admissions — so
 * the tabs sit in the same place on each and moving between them never changes the layout.
 */
export const IpdSectionHeader: React.FC<Props> = ({ active, subtitle, onNavigate, onAdmit, badges, actions }) => {
    const { isReadOnly, blockAction } = useSubscriptionReadOnly();
    const admit = () => { if (isReadOnly) { blockAction('Admitting patients'); return; } onAdmit?.(); };

    // One slim bar in the admin bar's deep indigo: title on the left, the screens in the middle,
    // Admit on the right. On narrow screens the tabs drop to a second row and scroll sideways, and
    // Admit moves to the roster's thumb-reach button.
    return (
        <div className="bg-brand-900 dark:bg-brand-950 rounded-2xl px-3 sm:px-4 py-2.5 text-white shadow-sm">
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-4 gap-y-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:flex-none">
                    <Hotel className="h-5 w-5 text-brand-200 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                        <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">Inpatient Department</h1>
                        <p className="text-[11px] text-brand-200 truncate">{subtitle}</p>
                    </div>
                </div>

                {onNavigate && (
                    <div role="tablist" aria-label="Inpatient screens"
                        className="order-last lg:order-none w-full lg:w-auto lg:flex-1 flex gap-1 p-1 rounded-xl bg-black/20 dark:bg-black/40 overflow-x-auto hide-scrollbar">
                        {TABS.map(t => {
                            const Icon = t.icon;
                            const selected = t.key === active;
                            const badge = badges?.[t.key];
                            return (
                                <button key={t.key} type="button" role="tab" aria-selected={selected}
                                    onClick={() => { if (!selected) onNavigate(t.key); }}
                                    className={cn('shrink-0 sm:flex-1 min-h-[40px] px-3 rounded-lg flex items-center justify-center gap-1.5 text-[13px] whitespace-nowrap transition-colors',
                                        selected
                                            ? 'bg-white dark:bg-zinc-900 text-brand-800 dark:text-brand-200 font-bold shadow-sm cursor-default'
                                            : 'text-white/80 font-semibold hover:bg-white/10 hover:text-white')}>
                                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span className="hidden md:inline">{t.label}</span>
                                    <span className="md:hidden">{t.short}</span>
                                    {!!badge && (
                                        <span className={cn('min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center',
                                            selected ? 'bg-brand-700 text-white' : 'bg-amber-400 text-slate-900')}>{badge}</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                    {actions}
                    {onAdmit && (
                        <button type="button" onClick={admit}
                            className="hidden sm:flex items-center justify-center min-h-[40px] px-4 rounded-lg text-[13px] font-bold bg-white text-brand-800 hover:bg-brand-50 transition-colors">
                            <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />Admit Patient
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
