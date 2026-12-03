import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { analyticsBoardApi, type GrowthForecast, type GrowthKpi, type HospitalGrowthData } from '../services/analyticsBoardApi';
import { Change, ErrorBlock, LoadingBlock, Panel, fmtInt } from './analyticsUi';
import { AreaMap, growthColour } from './AreaMap';
import { DistrictsPanel, IpdMixPanel, SegmentsPanel } from './GrowthBreakdowns';

const HORIZONS: { key: GrowthForecast['key']; label: string; title: string; unit: string }[] = [
    { key: 'day', label: 'Tomorrow', title: 'tomorrow', unit: 'day' },
    { key: 'week', label: 'Next 7 days', title: 'next 7 days', unit: 'week' },
    { key: 'month', label: 'Next 30 days', title: 'next 30 days', unit: '30 days' },
];
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHADES = ['#EEF2FF', '#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1', '#4338CA'];

const shade = (v: number, max: number) => (max <= 0 ? SHADES[0] : SHADES[Math.min(SHADES.length - 1, Math.round((v / max) * (SHADES.length - 1)))]);

/** The six figures an admin looks at first; the rest sit lower down. */
const HEADLINE_KPIS = ['visits', 'newPatients', 'noShow', 'online', 'revenuePerVisit', 'rxFilledHere'];

/** Past forecasts for this period have missed by 40% or more on average, over at least three checks. */
export const isUnreliable = (f: GrowthForecast) => (f.backtestCount ?? 0) >= 3 && (f.averageErrorPercent ?? 0) >= 40;

const KpiGrid: React.FC<{ kpis: GrowthKpi[] }> = ({ kpis }) => (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map(k => (
            <div key={k.key} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 flex flex-col gap-1">
                <span className="text-xs text-slate-600 dark:text-slate-300">{k.label}</span>
                <span className="text-2xl font-bold">{kpiValue(k)} <Change value={k.change} unit={k.changeUnit} higherIsBetter={k.higherIsBetter} /></span>
                <span className="text-[11px] text-slate-500">{k.note}</span>
            </div>
        ))}
    </div>
);

const kpiValue = (k: GrowthKpi) =>
    k.value == null ? '—' : k.unit === 'percent' ? `${k.value}%` : k.unit === 'inr' ? `₹${fmtInt(k.value)}` : fmtInt(k.value);

export const GrowthBoard: React.FC<{ hospitalId: string }> = ({ hospitalId }) => {
    const [horizon, setHorizon] = useState<GrowthForecast['key']>('week');
    const query = useQuery({
        queryKey: ['analytics', 'growth', hospitalId],
        queryFn: () => analyticsBoardApi.growth(hospitalId),
        enabled: !!hospitalId,
        staleTime: 10 * 60_000,
    });

    if (query.isLoading) return <LoadingBlock label="Reading every visit since the hospital opened…" />;
    if (query.isError || !query.data) return <ErrorBlock message={(query.error as Error)?.message ?? 'Could not load hospital growth.'} onRetry={() => query.refetch()} />;
    const data = query.data;
    const f = data.forecasts.find(x => x.key === horizon) ?? data.forecasts[0];
    const h = HORIZONS.find(x => x.key === f.key)!;
    const headline = HEADLINE_KPIS.map(k => data.kpis.find(x => x.key === k)).filter((k): k is GrowthKpi => !!k);
    const otherKpis = data.kpis.filter(k => !HEADLINE_KPIS.includes(k.key));
    const unreliable = isUnreliable(f);

    return (
        <div className="flex flex-col gap-5">
            {headline.length > 0 && <section aria-label="Last 30 days at a glance"><KpiGrid kpis={headline} /></section>}

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Forecast period">
                {HORIZONS.map(x => (
                    <button key={x.key} type="button" role="tab" aria-selected={horizon === x.key} onClick={() => setHorizon(x.key)}
                        className={cn('h-10 px-4 rounded-lg text-sm font-semibold border', horizon === x.key ? 'bg-indigo-700 border-indigo-700 text-white' : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700')}>
                        {x.label}
                    </button>
                ))}
            </div>

            <div className="flex flex-wrap gap-5 items-stretch">
                <Panel className="flex-[1_1_300px]" title={`Patients expected, ${h.title}`}>
                    <span className="text-5xl font-bold leading-none">{fmtInt(f.total)}</span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                        Likely range {fmtInt(f.low)}–{fmtInt(f.high)}
                        {f.changeVsPriorPercent != null && <> · <Change value={f.changeVsPriorPercent} /> on the last {h.unit}</>}
                    </span>
                    <div className="grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <Stat label="New patients" value={fmtInt(f.newPatients)} />
                        <Stat label="Admissions" value={fmtInt(f.admissions)} />
                        <Stat label="Likely no-shows" value={fmtInt(f.noShows)} />
                    </div>
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-col gap-1.5">
                        <span className="text-xs font-semibold">Why this number</span>
                        {f.drivers.length === 0 ? <span className="text-xs text-slate-500">A typical {h.unit}: nothing is pushing it up or down.</span> : f.drivers.map(d => (
                            <div key={d.what} className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                                <span>{d.what}</span><Change value={d.effectPercent} />
                            </div>
                        ))}
                    </div>
                    <p className={cn('text-[11px] rounded-lg p-2.5', unreliable
                        ? 'text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40'
                        : 'text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40')}>
                        {unreliable && <b className="block mb-0.5">Not yet reliable: go by the range, not the single number.</b>}
                        {f.lastForecast != null
                            ? <>Last {h.unit}: forecast {fmtInt(f.lastForecast)}, actual {fmtInt(f.lastActual)} ({Math.abs(f.lastErrorPercent ?? 0)}% off). Average miss over {f.backtestCount} checks: {f.averageErrorPercent}%.</>
                            : <>Not enough history yet to check this forecast against past {h.unit}s.</>}
                    </p>
                </Panel>

                <Panel className="flex-[3_1_620px]" title="Visits: what happened and what's coming" subtitle="Solid: actual · dashed: forecast · shaded: likely range">
                    <ForecastChart f={f} />
                    {f.bySpecialty.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                            {f.bySpecialty.map(s => (
                                <div key={s.name}>
                                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate" title={s.name}>{s.name}</div>
                                    <div className="text-base font-bold">{fmtInt(s.forecast)} <Change value={s.changePercent} /></div>
                                </div>
                            ))}
                        </div>
                    )}
                </Panel>
            </div>

            <SegmentsPanel segments={data.segments ?? []} />

            <IpdMixPanel mix={data.ipdMix ?? []} />

            <DistrictsPanel districts={data.districts ?? []} />

            <div className="flex flex-wrap gap-5 items-start">
                <Panel className="flex-[1_1_480px]" title="Where patients come from" subtitle="By pincode, last 90 days · circle size: visits · colour: growth on the 90 days before">
                    <AreaMap areas={data.areas} />
                    <div className="flex gap-4 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: growthColour(10) }} />growing</span>
                        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: growthColour(0) }} />steady</span>
                        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: growthColour(-10) }} />falling</span>
                    </div>
                </Panel>
                <Panel className="flex-[1_1_520px]" title="Areas: now and next month">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead><tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                <th className="text-left py-2">Area</th><th className="text-right">Visits 90 d</th><th className="text-right">Patients</th><th className="text-right">Growth</th><th className="text-right">Next month</th><th className="text-left pl-3">Top need here</th><th className="text-right">Searches</th><th className="text-left pl-3">Most searched</th>
                            </tr></thead>
                            <tbody>{data.areas.map(a => (
                                <tr key={a.label} className="border-b border-slate-100 dark:border-slate-800">
                                    <td className="py-2 font-semibold">{a.label || '—'}</td>
                                    <td className="text-right">{fmtInt(a.visits90Days)}</td>
                                    <td className="text-right">{fmtInt(a.patients90Days)}</td>
                                    <td className="text-right"><Change value={a.growthPercent} /></td>
                                    <td className="text-right">{fmtInt(a.nextMonthForecast)}</td>
                                    <td className="pl-3">{a.topSpecialty ?? '—'}</td>
                                    <td className="text-right" title={a.searches90Days == null ? 'No city on record to match searches' : `${a.bookedOnline90Days} of the visits here were booked online`}>{a.searches90Days == null ? '—' : fmtInt(a.searches90Days)}</td>
                                    <td className="pl-3">{a.topSearchedNeed ?? '—'}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                </Panel>
            </div>

            <Panel title="Demand we're missing" subtitle="Cities where people search Doctor Dekho for care but few come here · last 90 days, searches across all hospitals">
                {(data.demandGaps ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500">No city has enough searches yet. Searches carry the city the patient picks from December 2026.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead><tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                <th className="text-left py-2">City</th><th className="text-right">Searches</th><th className="text-right">Booked here online</th><th className="text-right">All visits from there</th><th className="text-left pl-3">Most searched for</th>
                            </tr></thead>
                            <tbody>{data.demandGaps.map(g => (
                                <tr key={g.city} className="border-b border-slate-100 dark:border-slate-800">
                                    <td className="py-2 font-semibold">{g.city}{g.state ? <span className="font-normal text-slate-500">, {g.state}</span> : null}</td>
                                    <td className="text-right">{fmtInt(g.searches90Days)}</td>
                                    <td className="text-right">{fmtInt(g.bookedOnlineHere90Days)}</td>
                                    <td className="text-right">{fmtInt(g.visitsHere90Days)}</td>
                                    <td className="pl-3">{g.topSearchedNeed ?? '—'}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                )}
            </Panel>

            <div className="flex flex-wrap gap-5 items-start">
                <Panel className="flex-[1_1_360px]" title="Who our patients are" subtitle={<>Patients seen in the last 12 months · <span className="text-blue-700 font-semibold">men</span> left, <span className="text-orange-700 font-semibold">women</span> right</>}>
                    <Pyramid data={data} />
                </Panel>
                <Panel className="flex-[2_1_600px]" title="Seasons: when each specialty gets busy" subtitle="Darker: busier than that specialty's average month, across all years · blank: not enough history yet">
                    <Seasons data={data} />
                </Panel>
            </div>

            {otherKpis.length > 0 && (
                <section aria-label="More figures, last 30 days" className="flex flex-col gap-2">
                    <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">More figures, last 30 days</h2>
                    <KpiGrid kpis={otherKpis} />
                </section>
            )}

            <div className="flex flex-wrap gap-5 items-start">
                <Panel className="flex-[1_1_480px]" title="A visit, step by step" subtitle="Median minutes, last 30 days · from token, consultation and billing times">
                    <Journey data={data} />
                </Panel>
                <Panel className="flex-[1_1_480px]" title="Busy hours next week" subtitle="Expected patients per hour, from the last 12 weeks · darker: more">
                    <BusyHours data={data} />
                </Panel>
            </div>

            <Panel title="Suggestions" subtitle="Drawn from the figures above; each says what it rests on">
                {data.suggestions.length === 0 ? <p className="text-sm text-slate-500">Nothing stands out right now.</p> : (
                    <div className="grid md:grid-cols-2 gap-3">
                        {data.suggestions.map((s, i) => (
                            <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col gap-1.5">
                                <span className="text-sm font-bold">{s.title}</span>
                                <span className="text-xs text-slate-700 dark:text-slate-300">{s.evidence}</span>
                            </div>
                        ))}
                    </div>
                )}
            </Panel>
        </div>
    );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div><div className="text-[11px] text-slate-500">{label}</div><div className="text-lg font-bold">{value}</div></div>
);

const ForecastChart: React.FC<{ f: GrowthForecast }> = ({ f }) => {
    const hist = f.history;
    if (hist.length === 0) return <p className="text-sm text-slate-500 py-8 text-center">No visits recorded yet.</p>;
    const values = [...hist.map(p => p.count), f.high, f.total];
    const top = Math.max(1, ...values) * 1.1;
    const n = hist.length + 1;
    const x = (i: number) => 10 + (i * 760) / Math.max(1, n - 1);
    const y = (v: number) => 210 - (v / top) * 190;
    const last = hist.length - 1;
    const label = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return (
        <div>
            <svg viewBox="0 0 780 230" className="w-full h-60" role="img" aria-label={`Past visits ending at ${hist[last].count}; forecast ${f.total}, likely ${f.low} to ${f.high}`}>
                <line x1="10" y1="210" x2="770" y2="210" stroke="#E2E8F0" />
                <polygon points={`${x(last)},${y(hist[last].count)} ${x(n - 1)},${y(f.high)} ${x(n - 1)},${y(f.low)}`} fill="#C7D2FE" fillOpacity="0.7" />
                <polyline points={hist.map((p, i) => `${x(i).toFixed(1)},${y(p.count).toFixed(1)}`).join(' ')} fill="none" stroke="#4338CA" strokeWidth="2.5" />
                <polyline points={`${x(last)},${y(hist[last].count)} ${x(n - 1)},${y(f.total)}`} fill="none" stroke="#4338CA" strokeWidth="2.5" strokeDasharray="7 5" />
                <circle cx={x(n - 1)} cy={y(f.total)} r="4" fill="#4338CA" />
                <text x={x(n - 1) - 6} y={y(f.total) - 8} fontSize="12" fill="#1E1B4B" textAnchor="end" fontWeight="700">{fmtInt(f.total)}</text>
            </svg>
            <div className="flex justify-between text-[11px] text-slate-500"><span>{label(hist[0].date)}</span><span>{f.key === 'day' ? 'tomorrow' : f.key === 'week' ? 'next 7 days' : 'next 30 days'}</span></div>
        </div>
    );
};

const Pyramid: React.FC<{ data: HospitalGrowthData }> = ({ data }) => {
    const max = Math.max(1, ...data.pyramid.flatMap(b => [b.male, b.female]));
    const total = data.pyramid.reduce((s, b) => s + b.male + b.female + b.other, 0);
    if (total === 0) return <p className="text-sm text-slate-500">No ages recorded for patients seen this year.</p>;
    return (
        <div className="flex flex-col gap-1.5">
            {data.pyramid.map(b => (
                <div key={b.band} className="grid grid-cols-[1fr_52px_1fr] items-center gap-2 text-[11px]">
                    <div className="flex justify-end items-center gap-1"><span className="text-slate-500">{b.male || ''}</span><span className="h-3 rounded-l bg-blue-700" style={{ width: `${(b.male / max) * 100}%` }} /></div>
                    <span className="text-center text-slate-700 dark:text-slate-300">{b.band}</span>
                    <div className="flex items-center gap-1"><span className="h-3 rounded-r bg-orange-600" style={{ width: `${(b.female / max) * 100}%` }} /><span className="text-slate-500">{b.female || ''}</span></div>
                </div>
            ))}
            <span className="text-[11px] text-slate-500 mt-1">{fmtInt(total)} patients with an age on record</span>
        </div>
    );
};

const Seasons: React.FC<{ data: HospitalGrowthData }> = ({ data }) => {
    if (data.seasonality.length === 0) return <p className="text-sm text-slate-500">Needs about a year of visits.</p>;
    const hasAny = data.seasonality.some(s => s.monthIndex.some(v => v != null));
    return (
        <div className="overflow-x-auto">
            <div className="grid gap-[3px] text-[11px] min-w-[560px]" style={{ gridTemplateColumns: '140px repeat(12, minmax(28px, 1fr))' }}>
                <span />
                {MONTHS.map((m, i) => <span key={i} className="text-center text-slate-500">{m}</span>)}
                {data.seasonality.map(s => (
                    <React.Fragment key={s.specialty}>
                        <span className="truncate text-slate-700 dark:text-slate-300 self-center" title={s.specialty}>{s.specialty}</span>
                        {s.monthIndex.map((v, i) => (
                            <span key={i} className="h-6 rounded" title={v == null ? 'not enough history' : `${Math.round((v - 1) * 100)}% vs average month`}
                                style={{ background: v == null ? 'transparent' : shade(Math.max(0, v - 0.7), 0.8), border: v == null ? '1px dashed #E2E8F0' : undefined }} />
                        ))}
                    </React.Fragment>
                ))}
            </div>
            {!hasAny && <p className="text-xs text-slate-500 mt-2">Each specialty needs close to a year of visits before a season can be told from chance.</p>}
        </div>
    );
};

const Journey: React.FC<{ data: HospitalGrowthData }> = ({ data }) => {
    const max = Math.max(1, ...data.journey.map(j => j.medianMinutes ?? 0));
    const worst = data.journey.reduce<typeof data.journey[number] | null>((w, j) => ((j.medianMinutes ?? 0) > (w?.medianMinutes ?? 0) ? j : w), null);
    return (
        <div className="flex flex-col gap-2.5">
            {data.journey.map(j => (
                <div key={j.step} className="grid grid-cols-[160px_1fr_90px] items-center gap-3">
                    <span className="text-sm">{j.step}</span>
                    <span className="h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                        <span className={cn('block h-3.5 rounded-full', j === worst ? 'bg-orange-600' : 'bg-indigo-600')} style={{ width: `${((j.medianMinutes ?? 0) / max) * 100}%` }} />
                    </span>
                    <span className="text-sm font-bold text-right">{j.medianMinutes == null ? '—' : `${j.medianMinutes} min`}<span className="block text-[10px] font-normal text-slate-500">{j.samples} visits</span></span>
                </div>
            ))}
            {data.journey.every(j => j.samples === 0) && <p className="text-xs text-slate-500">Needs QR check-in tokens with arrival and call times.</p>}
        </div>
    );
};

const BusyHours: React.FC<{ data: HospitalGrowthData }> = ({ data }) => {
    if (data.busyHours.length === 0) return <p className="text-sm text-slate-500">No appointment times in the last 12 weeks.</p>;
    const hours = Array.from(new Set(data.busyHours.map(b => b.hour))).sort((a, b) => a - b);
    const days = [1, 2, 3, 4, 5, 6, 0].filter(d => data.busyHours.some(b => b.dayOfWeek === d));
    const max = Math.max(...data.busyHours.map(b => b.predicted));
    const cell = (d: number, hr: number) => data.busyHours.find(b => b.dayOfWeek === d && b.hour === hr);
    const hourLabel = (hr: number) => (hr === 0 ? '12a' : hr < 12 ? `${hr}a` : hr === 12 ? '12p' : `${hr - 12}p`);
    return (
        <div className="overflow-x-auto">
            <div className="grid gap-[3px] text-[11px]" style={{ gridTemplateColumns: `44px repeat(${hours.length}, minmax(30px, 1fr))`, minWidth: 44 + hours.length * 33 }}>
                <span />
                {hours.map(hr => <span key={hr} className="text-center text-slate-500">{hourLabel(hr)}</span>)}
                {days.map(d => (
                    <React.Fragment key={d}>
                        <span className="text-slate-700 dark:text-slate-300 self-center">{DAYS[d]}</span>
                        {hours.map(hr => {
                            const c = cell(d, hr);
                            return <span key={hr} className="h-6 rounded" style={{ background: c ? shade(c.predicted, max) : 'transparent' }}
                                title={c ? `${DAYS[d]} ${hourLabel(hr)}: about ${c.predicted} patients${c.medianWaitMinutes != null ? `, median wait ${c.medianWaitMinutes} min` : ''}` : 'none expected'} />;
                        })}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
};
