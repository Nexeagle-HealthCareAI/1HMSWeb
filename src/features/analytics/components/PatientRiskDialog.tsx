import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { analyticsBoardApi, type PatientRiskExplanation } from '../services/analyticsBoardApi';
import { BandPill, bandStyle, DecisionSupportPill, ErrorBlock, LoadingBlock, fmtTime } from './analyticsUi';

export const PatientRiskDialog: React.FC<{ hospitalId: string; admissionId: string | null; onClose: () => void }> = ({ hospitalId, admissionId, onClose }) => {
    const query = useQuery({
        queryKey: ['analytics', 'patient-risk', hospitalId, admissionId],
        queryFn: () => analyticsBoardApi.patientRisk(hospitalId, admissionId!),
        enabled: !!admissionId,
        staleTime: 30_000,
    });

    return (
        <Dialog open={!!admissionId} onOpenChange={o => { if (!o) onClose(); }}>
            <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
                {query.isLoading && <LoadingBlock label="Working out the score and its reasons…" />}
                {query.isError && <ErrorBlock message={(query.error as Error).message} onRetry={() => query.refetch()} />}
                {query.data && <Explanation data={query.data} hospitalId={hospitalId} />}
            </DialogContent>
        </Dialog>
    );
};

const Explanation: React.FC<{ data: PatientRiskExplanation; hospitalId: string }> = ({ data, hospitalId }) => {
    const p = data.patient;
    const colour = bandStyle[p.band]?.text ?? '';
    const who = [p.age != null ? `${p.age}` : null, p.sex ? p.sex.charAt(0).toUpperCase() : null].filter(Boolean).join(' ');
    const bucket = data.calibration.find(c => c.label === data.chanceBucket);
    const maxObserved = Math.max(1, ...data.calibration.map(c => c.observedPercent ?? 0));

    return (
        <div className="flex flex-col gap-4">
            <DialogHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <DialogTitle className="text-xl">{p.patientName ?? p.patientId}</DialogTitle>
                        <DialogDescription>
                            {[who, p.patientId, p.bed, `day ${p.dayOfStay}`, p.diagnosis].filter(Boolean).join(' · ')}
                            <br />Scored {fmtTime(data.assessedAt)} from observations up to {fmtTime(data.dataUpTo)}
                        </DialogDescription>
                    </div>
                    <DecisionSupportPill />
                </div>
            </DialogHeader>

            <div className="grid md:grid-cols-3 gap-3">
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">What the score says</h3>
                    <div className="flex items-center gap-2"><span className={cn('text-4xl font-bold leading-none', p.stale ? 'text-slate-400' : colour)}>{p.score}</span><BandPill band={p.band} /></div>
                    {p.stale && <p className="text-sm font-medium text-amber-700 dark:text-amber-400">{p.lastObservationAt
                        ? <>From observations taken {fmtTime(p.lastObservationAt)}: this is how the patient was then. Take a new set before acting on it.</>
                        : <>No observations recorded in this stay, so this is not a score. Record a first set.</>}</p>}
                    <p className="text-sm">
                        {p.chancePercent != null
                            ? <>At this hospital, <b>{p.chancePercent}%</b> of patients scoring {data.chanceBucket} needed a rapid-response call, an ICU move or died within 24 h.</>
                            : <>Not enough past scores of {data.chanceBucket ?? 'this level'} here yet to give a percentage; the band follows NEWS2.</>}
                    </p>
                    <p className="text-xs text-slate-500">NEWS2 {p.news2}{data.qsofaCount > 0 ? ` · qSOFA ${data.qsofaCount}` : ''}{p.sepsisFlag ? ' · sepsis screen positive' : ''}</p>
                </section>

                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">How sure are we</h3>
                    {bucket ? (
                        <p className="text-sm">Of <b>{bucket.scores}</b> past scores of {bucket.label} here in the last {Math.round((data.calibrationDays ?? 180) / 30)} months, <b>{bucket.followedByEvent}</b> were followed by an event within 24 h.</p>
                    ) : <p className="text-sm">No past scores at this level yet.</p>}
                    <div className="flex items-end gap-1.5 h-16 border-b border-slate-200 dark:border-slate-800" aria-hidden="true">
                        {data.calibration.map(c => (
                            <span key={c.label} className={cn('flex-1 rounded-t', c.label === data.chanceBucket ? 'bg-indigo-700' : 'bg-indigo-200 dark:bg-indigo-900')}
                                style={{ height: `${Math.max(2, ((c.observedPercent ?? 0) / maxObserved) * 60)}px` }} title={`${c.label}: ${c.observedPercent ?? '—'}% of ${c.scores}`} />
                        ))}
                    </div>
                    <div className="flex gap-1.5 text-[10px] text-slate-500">{data.calibration.map(c => <span key={c.label} className="flex-1 text-center">{c.label}</span>)}</div>
                    <p className="text-[11px] text-slate-500">How often each score range really got worse here. Dark bar: this patient's range.</p>
                </section>

                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">NEWS2 response</h3>
                    <p className="text-sm">{data.protocol}</p>
                    <p className="text-[11px] text-slate-500">From the RCP NEWS2 clinical response, set by NEWS2 alone.</p>
                </section>
            </div>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-2">
                <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="text-base font-bold">How we got {p.score}</h3>
                    <span className="text-xs text-slate-500">Every point comes from one reading; nothing else is added</span>
                </div>
                {data.points.length === 0 ? <p className="text-sm text-slate-500">All the latest observations were in the normal range.</p> : data.points.map((pt, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_48px] items-center gap-3">
                        <div className="min-w-0"><div className="text-sm font-medium">{pt.label}</div><div className="text-[11px] text-slate-500">{pt.detail} · {pt.source}{pt.at ? ` · ${fmtTime(pt.at)}` : ''}</div></div>
                        <div className="h-3.5 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                            <div className={cn('h-3.5 rounded', pt.source === 'Lab' || pt.source === 'Trend' || pt.source === 'Registration' ? 'bg-orange-500' : 'bg-red-600')} style={{ width: `${(pt.points / 3) * 100}%` }} />
                        </div>
                        <span className="text-sm font-bold text-right">+{pt.points}</span>
                    </div>
                ))}
                {data.missing.length > 0 && (
                    <ul className="text-xs text-orange-900 dark:text-orange-200 bg-orange-50 dark:bg-orange-950/40 rounded-lg p-3 list-disc pl-6 flex flex-col gap-1">
                        {data.missing.map(m => <li key={m}>{m}</li>)}
                    </ul>
                )}
            </section>

            <div className="grid md:grid-cols-2 gap-3">
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                    <h3 className="text-base font-bold mb-2">Data the score used</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead><tr className="text-slate-500 border-b border-slate-200 dark:border-slate-800"><th className="text-left py-1.5">Item</th><th className="text-left">Value</th><th className="text-left">When</th><th className="text-left">From</th></tr></thead>
                            <tbody>
                                {data.dataUsed.map((d, i) => (
                                    <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                                        <td className="py-1.5">{d.item}</td>
                                        <td className={cn('font-semibold', d.abnormal && 'text-red-700 dark:text-red-400')}>{d.value}</td>
                                        <td>{fmtTime(d.at)}</td>
                                        <td className="text-slate-500">{d.source}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
                    <h3 className="text-base font-bold">Score over this stay</h3>
                    <StayChart data={data} />
                    <Feedback data={data} hospitalId={hospitalId} />
                </section>
            </div>
        </div>
    );
};

const StayChart: React.FC<{ data: PatientRiskExplanation }> = ({ data }) => {
    const pts = data.overStay;
    if (pts.length === 0) return <p className="text-sm text-slate-500">No observations during this stay.</p>;
    const t0 = new Date(pts[0].at).getTime();
    const t1 = Math.max(t0 + 1, new Date(data.assessedAt).getTime());
    const x = (iso: string) => 20 + ((new Date(iso).getTime() - t0) / (t1 - t0)) * 420;
    const top = Math.max(10, ...pts.map(p => p.total));
    const y = (v: number) => 120 - (v / top) * 105;
    return (
        <svg viewBox="0 0 460 150" className="w-full h-40" role="img" aria-label={`Score over the stay, from ${pts[0].total} to ${pts[pts.length - 1].total}`}>
            <line x1="20" y1="120" x2="440" y2="120" stroke="#E2E8F0" />
            <line x1="20" y1={y(5)} x2="440" y2={y(5)} stroke="#FCA5A5" strokeDasharray="4 4" />
            <text x="440" y={y(5) - 4} fontSize="10" fill="#B42318" textAnchor="end">medium from 5</text>
            <polyline points={pts.map(p => `${x(p.at).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')} fill="none" stroke="#B42318" strokeWidth="2.5" />
            {data.events.filter(e => new Date(e.at).getTime() >= t0).map((e, i) => (
                <g key={i}>
                    <circle cx={x(e.at)} cy={124} r="4" fill="#4338CA" />
                    <text x={x(e.at)} y={142} fontSize="10" fill="#334155" textAnchor="middle">{e.kind}</text>
                </g>
            ))}
            <text x="20" y="142" fontSize="10" fill="#64748B">{fmtTime(pts[0].at)}</text>
        </svg>
    );
};

const Feedback: React.FC<{ data: PatientRiskExplanation; hospitalId: string }> = ({ data, hospitalId }) => {
    const { toast } = useToast();
    const qc = useQueryClient();
    const [disagreeing, setDisagreeing] = useState(false);
    const [reason, setReason] = useState('');
    const save = useMutation({
        mutationFn: (response: 'AGREE' | 'KNEW' | 'DISAGREE') => analyticsBoardApi.saveFeedback({
            hospitalId, admissionId: data.patient.admissionId, modelKey: 'deterioration', score: data.patient.score, band: data.patient.band, response,
            reason: response === 'DISAGREE' ? reason : undefined,
        }),
        onSuccess: r => {
            toast({ title: r.message });
            setDisagreeing(false);
            setReason('');
            qc.invalidateQueries({ queryKey: ['analytics', 'patient-risk', hospitalId, data.patient.admissionId] });
        },
        onError: (e: Error) => toast({ title: 'Not saved', description: e.message, variant: 'destructive' }),
    });
    const f = data.feedback;
    return (
        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-col gap-2">
            <span className="text-sm font-semibold">Is this score right? Your answer is used to judge it.</span>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => save.mutate('AGREE')} disabled={save.isPending}>Agree, acting on it</Button>
                <Button size="sm" variant="outline" onClick={() => save.mutate('KNEW')} disabled={save.isPending}>Already knew</Button>
                <Button size="sm" variant="outline" onClick={() => setDisagreeing(d => !d)} disabled={save.isPending}>Disagree</Button>
            </div>
            {disagreeing && (
                <div className="flex flex-col gap-2">
                    <label htmlFor="disagree-reason" className="text-xs text-slate-600">What does the score miss? (for example: chronic low SpO2 from COPD)</label>
                    <Textarea id="disagree-reason" value={reason} onChange={e => setReason(e.target.value)} rows={2} maxLength={500} />
                    <Button size="sm" variant="destructive" className="self-start" onClick={() => save.mutate('DISAGREE')} disabled={save.isPending}>Send</Button>
                </div>
            )}
            {(f.agree + f.alreadyKnew + f.disagree) > 0 && (
                <span className="text-[11px] text-slate-500">For this patient so far: {f.agree} agreed, {f.alreadyKnew} already knew, {f.disagree} disagreed{f.recentReasons.length ? ` (“${f.recentReasons[0]}”)` : ''}.</span>
            )}
        </div>
    );
};
