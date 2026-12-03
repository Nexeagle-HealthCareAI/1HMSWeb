import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { analyticsBoardApi, type ClinicalAttention, type ClinicalModelSummary, type ClinicalOutcome, type ClinicalWorklistRow } from '../services/analyticsBoardApi';
import { BandPill, bandStyle, Change, ErrorBlock, LoadingBlock, Panel, Sparkline, fmtClock, fmtWhen } from './analyticsUi';
import { PatientRiskDialog } from './PatientRiskDialog';
import { TrackRecordDialog } from './TrackRecordDialog';

const toneText: Record<ClinicalAttention['tone'], string> = {
    critical: 'text-red-700 dark:text-red-400',
    warning: 'text-amber-700 dark:text-amber-400',
    info: 'text-slate-700 dark:text-slate-200',
};

const trustStyle: Record<ClinicalModelSummary['trust'], string> = {
    Reliable: 'text-emerald-800 bg-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-200',
    Fair: 'text-amber-800 bg-amber-100 dark:bg-amber-900/40 dark:text-amber-200',
    Weak: 'text-red-800 bg-red-100 dark:bg-red-900/40 dark:text-red-200',
    Learning: 'text-slate-700 bg-slate-200 dark:bg-slate-800 dark:text-slate-200',
};

const outcomeValue = (o: ClinicalOutcome) =>
    o.value == null ? '—' : o.unit === 'percent' ? `${o.value}%` : o.unit === 'days' ? `${o.value} d` : o.value.toLocaleString('en-IN');

const outcomeChange = (o: ClinicalOutcome): { value: number | null; unit: 'points' | 'count' | 'days' } => {
    const unit = o.unit === 'percent' ? 'points' : o.unit === 'days' ? 'days' : 'count';
    if (o.value == null || o.previous == null) return { value: null, unit };
    return { value: Math.round((o.value - o.previous) * 10) / 10, unit };
};

export const ClinicalBoard: React.FC<{ hospitalId: string }> = ({ hospitalId }) => {
    const [filter, setFilter] = useState<string | null>(null);
    const [openAdmission, setOpenAdmission] = useState<string | null>(null);
    const [trackOpen, setTrackOpen] = useState(false);

    const query = useQuery({
        queryKey: ['analytics', 'clinical', hospitalId],
        queryFn: () => analyticsBoardApi.clinical(hospitalId),
        enabled: !!hospitalId,
        staleTime: 60_000,
        refetchInterval: 120_000,
    });

    const data = query.data;
    const selected = data?.attention.find(a => a.key === filter) ?? null;
    const rows = useMemo(() => {
        if (!data) return [];
        if (!selected) return data.worklist;
        const ids = new Set(selected.admissionIds);
        return data.worklist.filter(r => ids.has(r.admissionId));
    }, [data, selected]);

    if (query.isLoading) return <LoadingBlock label="Scoring every inpatient from their latest observations…" />;
    if (query.isError || !data) return <ErrorBlock message={(query.error as Error)?.message ?? 'Could not load the clinical board.'} onRetry={() => query.refetch()} />;

    return (
        <div className="flex flex-col gap-5">
            <section aria-label="Needs attention now" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {data.attention.map(a => (
                    <button
                        key={a.key}
                        type="button"
                        onClick={() => setFilter(f => (f === a.key ? null : a.key))}
                        aria-pressed={filter === a.key}
                        className={cn(
                            'text-left rounded-xl border bg-white dark:bg-slate-950 p-3.5 flex flex-col gap-1 transition-colors min-h-[44px]',
                            filter === a.key ? 'border-indigo-600 ring-2 ring-indigo-200 dark:ring-indigo-900' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300',
                        )}
                    >
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{a.label}</span>
                        <span className={cn('text-3xl font-bold leading-none', a.count > 0 ? toneText[a.tone] : 'text-slate-400')}>{a.count}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{a.hint}</span>
                    </button>
                ))}
            </section>

            <div className="flex flex-wrap gap-5 items-start">
                <Panel
                    className="flex-[999_1_720px]"
                    title={selected ? `${selected.label} (${rows.length})` : 'Inpatients ranked by risk'}
                    subtitle="Risk of a rapid-response call, a move to ICU or death in the next 24 h · tap a patient to see why"
                    action={selected ? <button type="button" onClick={() => setFilter(null)} className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Show all inpatients</button> : undefined}
                >
                    {rows.length === 0 ? (
                        <p className="text-sm text-slate-500 py-6 text-center">{selected ? 'Nobody in this group right now.' : 'No patients admitted.'}</p>
                    ) : (
                        <div className="overflow-x-auto -mx-1">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                        <th className="text-left font-semibold py-2 px-2">Patient</th>
                                        <th className="text-left font-semibold py-2 px-2">Bed · day</th>
                                        <th className="text-left font-semibold py-2 px-2">NEWS2, last 24 h</th>
                                        <th className="text-left font-semibold py-2 px-2">Risk</th>
                                        <th className="text-left font-semibold py-2 px-2">Why</th>
                                        <th className="text-left font-semibold py-2 px-2">Readmit 30 d</th>
                                        <th className="py-2 px-2"><span className="sr-only">Details</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map(r => <WorklistRow key={r.admissionId} row={r} onOpen={() => setOpenAdmission(r.admissionId)} />)}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Panel>

                <Panel
                    className="flex-[1_1_340px]"
                    title="How our predictions have done"
                    subtitle="Last 90 days at this hospital, checked against what happened"
                    action={<button type="button" onClick={() => setTrackOpen(true)} className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Track record →</button>}
                >
                    {data.models.map(m => (
                        <div key={m.key} className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-col gap-1.5">
                            <div className="flex justify-between gap-2">
                                <span className="text-sm font-semibold">{m.name}</span>
                                <span className={cn('text-[11px] font-semibold rounded-full px-2 py-0.5', trustStyle[m.trust])}>{m.trust}</span>
                            </div>
                            <span className="text-xs text-slate-700 dark:text-slate-300">{m.headline}</span>
                            {m.caughtPercent != null && (
                                <div className="h-1.5 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                                    <div className="h-1.5 bg-indigo-600" style={{ width: `${Math.min(100, m.caughtPercent)}%` }} />
                                </div>
                            )}
                            <span className="text-[11px] text-slate-500">{m.detail}</span>
                        </div>
                    ))}
                </Panel>
            </div>

            <Panel title="Clinical outcomes, last 30 days" subtitle="Against the 30 days before · bars are the last four weeks">
                <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                    {data.outcomes.map(o => {
                        const ch = outcomeChange(o);
                        const top = Math.max(1, ...o.weekly);
                        return (
                            <div key={o.key} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex flex-col gap-1.5">
                                <span className="text-xs text-slate-600 dark:text-slate-300">{o.label}</span>
                                <span className="flex items-baseline gap-1.5">
                                    <span className="text-xl font-bold">{outcomeValue(o)}</span>
                                    <Change value={ch.value} unit={ch.unit} higherIsBetter={o.higherIsBetter} />
                                </span>
                                {o.weekly.length > 0 && (
                                    <div className="flex items-end gap-1 h-6" aria-hidden="true">
                                        {o.weekly.map((w, i) => <span key={i} className="flex-1 rounded-sm bg-indigo-200 dark:bg-indigo-900" style={{ height: `${Math.max(2, (w / top) * 24)}px` }} />)}
                                    </div>
                                )}
                                <span className="text-[11px] text-slate-500">{o.note}</span>
                            </div>
                        );
                    })}
                </div>
            </Panel>

            <p className="text-[11px] text-slate-500">
                Scores follow NEWS2 (Royal College of Physicians) with labelled extra points. A percentage is shown only when this hospital has enough past scores in that range to say how often patients like this got worse.
                Updated {fmtClock(data.asOf)}.
            </p>

            <PatientRiskDialog hospitalId={hospitalId} admissionId={openAdmission} onClose={() => setOpenAdmission(null)} />
            <TrackRecordDialog hospitalId={hospitalId} open={trackOpen} onClose={() => setTrackOpen(false)} />
        </div>
    );
};

const WorklistRow: React.FC<{ row: ClinicalWorklistRow; onOpen: () => void }> = ({ row, onOpen }) => {
    const colour = row.stale ? 'text-slate-400' : bandStyle[row.band]?.text ?? '';
    const neverObserved = row.stale && !row.lastObservationAt;
    const who = [row.age != null ? `${row.age}` : null, row.sex ? row.sex.charAt(0).toUpperCase() : null].filter(Boolean).join(' ');
    return (
        <tr className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60 cursor-pointer" onClick={onOpen}>
            <td className="py-2.5 px-2 align-middle">
                <div className="font-semibold">{row.patientName ?? row.patientId}</div>
                <div className="text-xs text-slate-500">{[who, row.diagnosis].filter(Boolean).join(' · ') || row.patientId}</div>
            </td>
            <td className="py-2.5 px-2 align-middle whitespace-nowrap">
                {row.bed ?? '—'}{row.inIcu && <span className="ml-1 text-[10px] font-bold text-indigo-700">ICU</span>}
                <div className="text-xs text-slate-500">Day {row.dayOfStay}</div>
            </td>
            <td className="py-2.5 px-2 align-middle">
                <div className={cn('flex items-center gap-2', colour)}>
                    <Sparkline values={row.last24h.map(p => p.news2)} max={12} label={`NEWS2 over the last 24 hours: ${row.last24h.map(p => p.news2).join(', ') || 'none'}`} />
                    <span className={cn('font-semibold', row.stale ? 'text-slate-400' : 'text-slate-900 dark:text-slate-100')}>{row.news2}</span>
                </div>
                <div className={cn('text-[11px]', row.stale ? 'text-amber-700 dark:text-amber-400 font-medium' : 'text-slate-500')}>
                    {row.lastObservationAt ? `last ${fmtWhen(row.lastObservationAt)}` : 'no observations'}
                </div>
            </td>
            <td className="py-2.5 px-2 align-middle whitespace-nowrap">
                {row.stale
                    ? <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300" title={neverObserved ? 'No observations recorded in this stay' : `${row.band} from old readings`}>{neverObserved ? 'No readings' : 'Old readings'}</span>
                    : <BandPill band={row.band} />}
                <div className="text-[11px] text-slate-500 mt-0.5">{neverObserved ? 'not scored' : <>{row.stale ? `was ${row.band.toLowerCase()} · ` : ''}score {row.score}</>}{row.chancePercent != null ? ` · ${row.chancePercent}% here` : ''}{row.sepsisFlag ? ' · sepsis screen +' : ''}</div>
            </td>
            <td className="py-2.5 px-2 align-middle text-xs text-slate-700 dark:text-slate-300 max-w-[280px]">
                {row.stale && <span className="block text-amber-700 dark:text-amber-400 font-medium">{neverObserved ? 'Record a first set of observations' : 'Take a new set of observations'}</span>}
                {neverObserved ? null : row.topDrivers.length === 0 ? 'Nothing abnormal in the latest observations' : row.topDrivers.map(d => `${d.label} ${d.detail}`).join(' · ')}
            </td>
            <td className="py-2.5 px-2 align-middle text-xs whitespace-nowrap">{row.laceBand} <span className="text-slate-500">(LACE {row.laceScore})</span></td>
            <td className="py-2.5 px-2 align-middle">
                <button type="button" onClick={e => { e.stopPropagation(); onOpen(); }} className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap min-h-[32px]">Why? →</button>
            </td>
        </tr>
    );
};
