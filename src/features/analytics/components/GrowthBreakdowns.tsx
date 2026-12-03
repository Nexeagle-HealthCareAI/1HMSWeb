import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import type { GrowthDistrict, GrowthIpdCategory, GrowthSegment } from '../services/analyticsBoardApi';
import { Change, Panel, fmtInt } from './analyticsUi';

/** Where patients come from, ranked by district, with the busiest towns in each. */
export const DistrictsPanel: React.FC<{ districts: GrowthDistrict[] }> = ({ districts }) => {
    const max = Math.max(1, ...districts.map(d => d.visits90Days));
    return (
        <Panel title="Where most patients come from" subtitle="By district, last 90 days, with the busiest blocks in each (city when no block is recorded) · district from the patient's record or their pincode">
            {districts.length === 0 ? <p className="text-sm text-slate-500">No districts or pincodes on patient records yet.</p> : (
                <div className="flex flex-col gap-2.5">
                    {districts.map((d, i) => (
                        <div key={d.district} className="grid grid-cols-[24px_minmax(0,1.2fr)_minmax(0,2fr)_auto] items-center gap-3">
                            <span className="text-xs font-bold text-slate-400 text-right">{i + 1}</span>
                            <div className="min-w-0">
                                <div className="text-sm font-semibold truncate">{d.district}{d.state ? <span className="font-normal text-slate-500">, {d.state}</span> : null}</div>
                                <div className="text-[11px] text-slate-500 truncate" title={d.topPlaces.join(', ')}>{d.topPlaces.join(' · ') || '—'}</div>
                            </div>
                            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                                <div className="h-3 rounded-full bg-indigo-600" style={{ width: `${(d.visits90Days / max) * 100}%` }} />
                            </div>
                            <div className="text-right text-xs whitespace-nowrap">
                                <span className="text-sm font-bold">{fmtInt(d.visits90Days)}</span> <span className="text-slate-500">({d.sharePercent}%)</span> <Change value={d.growthPercent} />
                                <div className="text-[11px] text-slate-500">next month ~{fmtInt(d.nextMonthForecast)}</div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </Panel>
    );
};

const SegmentBlock: React.FC<{ title: string; rows: GrowthSegment[]; period: 7 | 30 }> = ({ title, rows, period }) => {
    const value = (r: GrowthSegment) => (period === 7 ? r.next7Days : r.next30Days);
    const max = Math.max(1, ...rows.map(value));
    if (rows.length === 0) return (
        <div><h3 className="text-sm font-semibold mb-1">{title}</h3><p className="text-xs text-slate-500">Not enough records with this detail.</p></div>
    );
    return (
        <div className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold">{title}</h3>
            {rows.map(r => (
                <div key={r.segment} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{r.segment}</span>
                    <span className="h-3 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                        <span className={cn('block h-3 rounded', r.segment === 'Female' ? 'bg-orange-600' : r.segment === 'Male' ? 'bg-blue-700' : 'bg-indigo-600')} style={{ width: `${(value(r) / max) * 100}%` }} />
                    </span>
                    <span className="whitespace-nowrap text-right"><b>{fmtInt(value(r))}</b> {period === 30 && <Change value={r.changePercent} />}</span>
                </div>
            ))}
        </div>
    );
};

/** OPD visits and IPD admissions expected next week or month, by sex and age group. */
export const SegmentsPanel: React.FC<{ segments: GrowthSegment[] }> = ({ segments }) => {
    const [period, setPeriod] = useState<7 | 30>(30);
    const pick = (kind: 'opd' | 'ipd', dimension: 'sex' | 'age') => segments.filter(s => s.kind === kind && s.dimension === dimension);
    return (
        <Panel
            title="Who is expected next"
            subtitle={period === 30 ? 'Expected in the next 30 days · change against the last 30 days' : 'Expected in the next 7 days'}
            action={
                <div className="flex gap-1" role="tablist" aria-label="Period">
                    {([7, 30] as const).map(p => (
                        <button key={p} type="button" role="tab" aria-selected={period === p} onClick={() => setPeriod(p)}
                            className={cn('h-9 px-3 rounded-lg text-xs font-semibold border', period === p ? 'bg-indigo-700 border-indigo-700 text-white' : 'border-slate-300 dark:border-slate-700')}>
                            {p} days
                        </button>
                    ))}
                </div>
            }
        >
            <div className="grid md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-4">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">OPD visits</span>
                    <SegmentBlock title="By sex" rows={pick('opd', 'sex')} period={period} />
                    <SegmentBlock title="By age" rows={pick('opd', 'age')} period={period} />
                </div>
                <div className="flex flex-col gap-4">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">IPD admissions</span>
                    <SegmentBlock title="By sex" rows={pick('ipd', 'sex')} period={period} />
                    <SegmentBlock title="By age" rows={pick('ipd', 'age')} period={period} />
                </div>
            </div>
            <p className="text-[11px] text-slate-500">Each group is forecast from its own pattern, then scaled to the hospital's total. Patients with no sex or age on record are left out of that view.</p>
        </Panel>
    );
};

/** The most common kinds of admission, by specialty or by condition. */
export const IpdMixPanel: React.FC<{ mix: GrowthIpdCategory[] }> = ({ mix }) => {
    const [grouping, setGrouping] = useState<'specialty' | 'condition'>('specialty');
    const rows = mix.filter(m => m.grouping === grouping);
    const max = Math.max(1, ...rows.map(r => r.admissions90Days));
    const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`);
    return (
        <Panel
            title="Which admissions are most common"
            subtitle="Last 90 days against the 90 before · next 30 days forecast · condition: ICD-10 group of the discharge diagnosis, or the diagnosis as written"
            action={
                <div className="flex gap-1" role="tablist" aria-label="Group by">
                    {(['specialty', 'condition'] as const).map(g => (
                        <button key={g} type="button" role="tab" aria-selected={grouping === g} onClick={() => setGrouping(g)}
                            className={cn('h-9 px-3 rounded-lg text-xs font-semibold border', grouping === g ? 'bg-indigo-700 border-indigo-700 text-white' : 'border-slate-300 dark:border-slate-700')}>
                            {g === 'specialty' ? 'By specialty' : 'By condition'}
                        </button>
                    ))}
                </div>
            }
        >
            {rows.length === 0 ? <p className="text-sm text-slate-500">No admissions in the last 90 days.</p> : (
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead><tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <th className="text-left py-2">{grouping === 'specialty' ? 'Specialty' : 'Condition'}</th>
                            <th className="text-left w-[22%]">Admissions, 90 d</th><th className="text-right">Change</th><th className="text-right">Next 30 d</th>
                            <th className="text-right">Men / women</th><th className="text-right">60+</th><th className="text-right">Under 18</th><th className="text-right">Avg stay</th>
                        </tr></thead>
                        <tbody>{rows.map(r => (
                            <tr key={r.category} className="border-b border-slate-100 dark:border-slate-800 align-top">
                                <td className="py-2 pr-2">
                                    <div className="font-semibold">{r.category}</div>
                                    {r.commonDiagnoses.length > 0 && <div className="text-[11px] text-slate-500">{r.commonDiagnoses.join(' · ')}</div>}
                                </td>
                                <td className="py-2">
                                    <div className="flex items-center gap-2">
                                        <span className="h-2.5 rounded bg-indigo-600" style={{ width: `${Math.max(4, (r.admissions90Days / max) * 100)}%` }} aria-hidden="true" />
                                        <b>{r.admissions90Days}</b>
                                    </div>
                                </td>
                                <td className="text-right py-2"><Change value={r.growthPercent} /></td>
                                <td className="text-right py-2 font-semibold">{fmtInt(r.next30Forecast)}</td>
                                <td className="text-right py-2 whitespace-nowrap">{pct(r.malePercent)} / {pct(r.femalePercent)}</td>
                                <td className="text-right py-2">{pct(r.over60Percent)}</td>
                                <td className="text-right py-2">{pct(r.under18Percent)}</td>
                                <td className="text-right py-2">{r.averageStayDays == null ? '—' : `${r.averageStayDays} d`}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                </div>
            )}
        </Panel>
    );
};
