import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import { DecisionSupportPill, LoadingBlock } from './analyticsUi';
import { ClinicalBoard } from './ClinicalBoard';
import { GrowthBoard } from './GrowthBoard';

// The earlier visit-count dashboard stays one tap away: lapsed patients, the city map and the
// doctor tables still live there.
const AdminDashboard = lazy(() => import('@/features/dashboard/components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));

const VIEWS = [
    { key: 'clinical', label: 'Clinical', title: 'Clinical board', subtitle: 'Who needs attention now, why, and how often these warnings have been right' },
    { key: 'growth', label: 'Hospital growth', title: 'Hospital growth and forecast', subtitle: 'Forecasts by day, week and month, where patients come from, who they are, seasons and the time each visit takes' },
    { key: 'visits', label: 'Visit counts', title: 'Visit counts', subtitle: 'Visits by doctor, department, age and city' },
] as const;

type ViewKey = typeof VIEWS[number]['key'];

export const AnalyticsBoard: React.FC = () => {
    const hospitalId = useAuthStore(s => s.hospitalId) ?? '';
    const [params, setParams] = useSearchParams();
    const view = (VIEWS.find(v => v.key === params.get('view'))?.key ?? 'clinical') as ViewKey;
    const current = VIEWS.find(v => v.key === view)!;

    return (
        <div className="max-w-[1440px] mx-auto w-full px-3 md:px-6 py-5 flex flex-col gap-5">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-col gap-2 min-w-0">
                    <nav className="flex gap-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl p-1 w-max max-w-full overflow-x-auto" aria-label="Analytics views">
                        {VIEWS.map(v => (
                            <button key={v.key} type="button" aria-current={view === v.key ? 'page' : undefined}
                                onClick={() => setParams(p => { const n = new URLSearchParams(p); n.set('view', v.key); return n; }, { replace: true })}
                                className={cn('px-4 h-9 rounded-lg text-sm font-semibold whitespace-nowrap',
                                    view === v.key ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300')}>
                                {v.label}
                            </button>
                        ))}
                    </nav>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{current.title}</h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{current.subtitle}</p>
                </div>
                {view === 'clinical' && <DecisionSupportPill />}
            </header>

            {!hospitalId ? (
                <LoadingBlock label="Choose a hospital to see its analytics." />
            ) : view === 'clinical' ? (
                <ClinicalBoard hospitalId={hospitalId} />
            ) : view === 'growth' ? (
                <GrowthBoard hospitalId={hospitalId} />
            ) : (
                <Suspense fallback={<LoadingBlock label="Loading visit counts…" />}>
                    <AdminDashboard />
                </Suspense>
            )}
        </div>
    );
};

export default AnalyticsBoard;
