import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { analyticsBoardApi, type ClinicalTrackRecord } from '../services/analyticsBoardApi';
import { ErrorBlock, LoadingBlock, fmtTime } from './analyticsUi';

export const TrackRecordDialog: React.FC<{ hospitalId: string; open: boolean; onClose: () => void }> = ({ hospitalId, open, onClose }) => {
    const [days, setDays] = useState(90);
    const [tab, setTab] = useState('deterioration');
    const query = useQuery({
        queryKey: ['analytics', 'track-record', hospitalId, days],
        queryFn: () => analyticsBoardApi.trackRecord(hospitalId, days),
        enabled: open && !!hospitalId,
        staleTime: 5 * 60_000,
    });
    const model = query.data?.find(m => m.key === tab) ?? query.data?.[0];

    return (
        <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
            <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl">How our predictions have done</DialogTitle>
                    <DialogDescription>
                        Every score is checked against what happened next. Past stays are re-scored from their recorded observations with the rules used today.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap gap-2 items-center justify-between">
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Prediction">
                        {(query.data ?? []).map(m => (
                            <button key={m.key} type="button" role="tab" aria-selected={tab === m.key} onClick={() => setTab(m.key)}
                                className={cn('h-10 px-4 rounded-lg text-sm font-semibold border', tab === m.key ? 'bg-indigo-700 border-indigo-700 text-white' : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700')}>
                                {m.name}
                            </button>
                        ))}
                    </div>
                    <label className="text-xs text-slate-600 flex items-center gap-2">Period
                        <select value={days} onChange={e => setDays(Number(e.target.value))} className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-sm">
                            <option value={30}>30 days</option><option value={90}>90 days</option><option value={180}>180 days</option><option value={365}>1 year</option>
                        </select>
                    </label>
                </div>
                {query.isLoading && <LoadingBlock label="Re-scoring past stays and checking them against outcomes…" />}
                {query.isError && <ErrorBlock message={(query.error as Error).message} onRetry={() => query.refetch()} />}
                {model && <Record model={model} />}
            </DialogContent>
        </Dialog>
    );
};

const Record: React.FC<{ model: ClinicalTrackRecord }> = ({ model }) => {
    const maxPct = Math.max(1, ...model.calibration.map(c => c.observedPercent ?? 0));
    const fb = model.feedback;
    const fbTotal = fb.agree + fb.alreadyKnew + fb.disagree;
    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {model.kpis.map(k => (
                    <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                        <div className="text-xs text-slate-600 dark:text-slate-300">{k.label}</div>
                        <div className="text-2xl font-bold">{k.value}</div>
                        <div className="text-[11px] text-slate-500">{k.note}</div>
                    </div>
                ))}
            </div>
            <div className="grid md:grid-cols-2 gap-3">
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-2">
                    <h3 className="text-base font-bold">What the score said, and what happened</h3>
                    <p className="text-xs text-slate-500">For each score range: how many scores, and how many were followed by the event. Rising bars mean higher scores really are riskier.</p>
                    {model.calibration.length === 0 ? <p className="text-sm text-slate-500">Not enough scores yet.</p> : model.calibration.map(c => (
                        <div key={c.label} className="grid grid-cols-[64px_1fr_120px] items-center gap-3 text-sm">
                            <span className="font-medium">{c.label}</span>
                            <span className="h-3 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true"><span className="block h-3 bg-indigo-600" style={{ width: `${((c.observedPercent ?? 0) / maxPct) * 100}%` }} /></span>
                            <span className="text-xs text-right">{c.observedPercent != null ? `${c.observedPercent}%` : '—'} <span className="text-slate-500">({c.followedByEvent} of {c.scores})</span></span>
                        </div>
                    ))}
                </section>
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
                    <h3 className="text-base font-bold">Month by month</h3>
                    {model.months.length === 0 ? <p className="text-sm text-slate-500">No months to show.</p> : model.months.map(m => (
                        <div key={m.month} className="grid grid-cols-[90px_1fr_110px] items-center gap-3 text-sm">
                            <span className="font-medium">{m.month}</span>
                            <span className="h-3 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true"><span className="block h-3 bg-indigo-600" style={{ width: `${m.caughtPercent ?? 0}%` }} /></span>
                            <span className="text-xs text-right">{m.events === 0 ? 'no events' : `${m.caught} of ${m.events} caught`}</span>
                        </div>
                    ))}
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-col gap-1.5">
                        <span className="text-sm font-semibold">What doctors and nurses told us</span>
                        {fbTotal === 0 ? <span className="text-xs text-slate-500">No answers yet. They appear here once staff use the Agree / Disagree buttons.</span> : (
                            <>
                                <div className="flex h-3 rounded overflow-hidden" aria-hidden="true">
                                    <span className="bg-indigo-700" style={{ width: `${(fb.agree / fbTotal) * 100}%` }} />
                                    <span className="bg-indigo-300" style={{ width: `${(fb.alreadyKnew / fbTotal) * 100}%` }} />
                                    <span className="bg-amber-500" style={{ width: `${(fb.disagree / fbTotal) * 100}%` }} />
                                </div>
                                <span className="text-xs text-slate-700 dark:text-slate-300">{fb.agree} agreed and acted · {fb.alreadyKnew} already knew · {fb.disagree} disagreed{fb.recentReasons.length ? ` (“${fb.recentReasons.join('”, “')}”)` : ''}</span>
                            </>
                        )}
                    </div>
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                        <span className="text-sm font-semibold">How it works</span>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{model.method}</p>
                    </div>
                </section>
            </div>
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                <h3 className="text-base font-bold">Patients we missed</h3>
                <p className="text-xs text-slate-500 mb-2">Each miss, with what the score showed before it and the likely reason</p>
                {model.misses.length === 0 ? <p className="text-sm text-slate-500">None in this period.</p> : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead><tr className="text-slate-500 border-b border-slate-200 dark:border-slate-800"><th className="text-left py-1.5">Patient</th><th className="text-left">What happened</th><th className="text-left">When</th><th className="text-left">Score before</th><th className="text-left">Why we missed it</th></tr></thead>
                            <tbody>{model.misses.map((m, i) => (
                                <tr key={i} className="border-b border-slate-100 dark:border-slate-800 align-top">
                                    <td className="py-1.5 font-semibold">{m.patient}</td><td>{m.what}</td><td>{fmtTime(m.at)}</td><td>{m.scoreBefore}</td><td>{m.whyMissed}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
};
