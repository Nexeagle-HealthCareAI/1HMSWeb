import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LoadingState, ErrorState } from '@/features/billing/components/StatePanel';
import {
  fetchGrowthCurve, type GrowthCurveData, type GrowthCurvePoint, type GrowthMeasure, type GrowthPeriod,
} from '../services/growthCurveApi';
import { LAST, MONTHS_LONG, THIS, formatValue, longLabel, shortLabel } from '../services/growthCurveFormat';

const MEASURES: { key: GrowthMeasure; label: string; noun: string }[] = [
  { key: 'visits', label: 'OPD visits', noun: 'OPD visits' },
  { key: 'patients', label: 'New patients', noun: 'new patients' },
  { key: 'admissions', label: 'Admissions', noun: 'admissions' },
  { key: 'revenue', label: 'Revenue', noun: 'money received' },
];
const PERIODS: { key: GrowthPeriod; label: string }[] = [
  { key: 'day', label: 'Day' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }, { key: 'year', label: 'Year' },
];
const unitWord = (p: GrowthPeriod, n = 2) => (n === 1 ? p : `${p}s`);
const signed = (v: number) => `${v >= 0 ? '+' : ''}${v}%`;

interface Row {
  label: string;
  point: GrowthCurvePoint;
  actual: number | null;
  forecast: number | null;
  band: [number, number] | null;
  earlier: number | null;
}

interface Props {
  hospitalId: string;
}

export const GrowthCurveCard: React.FC<Props> = ({ hospitalId }) => {
  const [measure, setMeasure] = useState<GrowthMeasure>('visits');
  const [period, setPeriod] = useState<GrowthPeriod>('month');
  const [showEarlier, setShowEarlier] = useState(true);
  const [data, setData] = useState<GrowthCurveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchGrowthCurve(hospitalId, measure, period);
      if (!res?.success || !res.data) throw new Error(res?.message || 'Could not load the growth curve');
      setData(res.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load the growth curve');
    } finally {
      setLoading(false);
    }
  }, [hospitalId, measure, period]);

  useEffect(() => { load(); }, [load]);

  const name = MEASURES.find(m => m.key === measure)!;
  const fmt = useCallback((v: number | null | undefined) => formatValue(data?.unit ?? 'count', v), [data?.unit]);

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const lastActual = [...data.points].reverse().find(p => p.actual != null);
    return data.points.map(p => {
      // The forecast line starts from the last recorded period so the two lines meet.
      const join = data.hasForecast && p === lastActual;
      return {
        label: shortLabel(data.period, p.start),
        point: p,
        actual: p.actual,
        forecast: p.forecast ?? (join ? p.actual : null),
        band: p.low != null && p.high != null ? [p.low, p.high] : join && p.actual != null ? [p.actual, p.actual] : null,
        earlier: p.earlierForecast,
      };
    });
  }, [data]);

  const current = data?.points.find(p => p.isCurrent) ?? null;
  const ahead = data?.points.filter(p => p.forecast != null && !p.isCurrent) ?? [];
  const accuracy = data?.averageErrorPercent != null ? Math.max(0, Math.round(100 - data.averageErrorPercent)) : null;

  const reasons = useMemo(() => {
    if (!data) return [];
    const p = data.period;
    const recent = data.recentChangePercent == null
      ? `Not enough complete ${unitWord(p)} yet to compare.`
      : p === 'year'
        ? `${name.label} changed by ${signed(data.recentChangePercent)} last year compared with the year before.`
        : `${name.label} changed by ${signed(data.recentChangePercent)} over the last ${data.recentPeriods} ${unitWord(p, data.recentPeriods)} compared with the ${data.recentPeriods} before.`;
    let pattern: { title: string; text: string };
    if ((p === 'day' || p === 'week') && data.busiestWeekday && data.quietestWeekday) {
      pattern = {
        title: 'Day of the week',
        text: `${data.busiestWeekday}s run ${signed(data.busiestWeekdayPercent ?? 0)} against an average day and ${data.quietestWeekday}s ${signed(data.quietestWeekdayPercent ?? 0)}, so each day is forecast with its own weekday pattern.`,
      };
    } else if (p === 'month' && data.highestMonth && data.lowestMonth) {
      pattern = {
        title: 'Time of year',
        text: `${MONTHS_LONG[data.highestMonth - 1]} has run highest (${signed(data.highestMonthPercent ?? 0)}) and ${MONTHS_LONG[data.lowestMonth - 1]} lowest (${signed(data.lowestMonthPercent ?? 0)}); coming months follow the same pattern.`,
      };
    } else if (p === 'year') {
      pattern = { title: 'Year on year', text: 'Each year is the sum of its days, forecast from the recent level, the weekday pattern and the time of year.' };
    } else {
      pattern = { title: 'Time of year', text: 'There is less than a year of records, so the forecast follows the recent level and trend only.' };
    }
    return [
      { n: '1', title: 'Recent direction', text: recent },
      { n: '2', ...pattern },
      { n: '3', title: 'Range, not a promise', text: 'The shaded band is where the real number will most likely fall. It widens the further ahead the forecast looks.' },
    ];
  }, [data, name.label]);

  const lastChange = data?.lastChangePercent;
  const kpis = data ? [
    {
      label: LAST[data.period],
      value: fmt(data.lastCompleteValue),
      note: lastChange == null ? 'Nothing to compare yet' : `${lastChange >= 0 ? '▲' : '▼'} ${Math.abs(lastChange)}% on the ${unitWord(data.period, 1)} before`,
      tone: lastChange == null ? 'muted' : lastChange >= 0 ? 'up' : 'down',
    },
    {
      label: `${THIS[data.period]} (${data.hasForecast ? 'expected' : 'so far'})`,
      value: data.hasForecast ? fmt(current?.forecast) : fmt(current?.soFar),
      note: data.hasForecast ? `So far ${fmt(current?.soFar)} · likely ${fmt(current?.low)} to ${fmt(current?.high)}` : 'The forecast starts once there are four weeks of records',
      tone: 'forecast',
    },
    {
      label: `Next ${ahead.length} ${unitWord(data.period, ahead.length)} (forecast)`,
      value: ahead.length ? fmt(ahead.reduce((a, p) => a + (p.forecast ?? 0), 0)) : '–',
      note: 'Total expected',
      tone: 'muted',
    },
    {
      label: 'Forecast accuracy',
      value: accuracy != null ? `${accuracy}%` : 'Not yet',
      note: accuracy != null ? `Off by ${data.averageErrorPercent}% on average, last ${data.backtestCount} ${unitWord(data.period, data.backtestCount)}` : 'Needs more history to check',
      tone: 'muted',
    },
  ] : [];

  const firstFuture = rows.find(r => r.point.isCurrent)?.label;
  const lastLabel = rows.length ? rows[rows.length - 1].label : undefined;

  return (
    <section aria-labelledby="growth-curve-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="growth-curve-title" className="text-lg font-semibold text-slate-900 dark:text-white">Growth</h2>
        <Button size="sm" variant="outline" className="h-9 gap-1.5 rounded-xl px-3 text-xs" onClick={() => load()} disabled={loading}>
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div role="group" aria-label="What to show" className="flex flex-wrap gap-2">
          {MEASURES.map(m => (
            <button
              key={m.key}
              type="button"
              aria-pressed={measure === m.key}
              onClick={() => setMeasure(m.key)}
              className={cn('min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors',
                measure === m.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200')}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Group by" className="flex gap-0.5 rounded-xl bg-brand-50 p-1 dark:bg-brand-950/40">
          {PERIODS.map(p => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={cn('min-h-[40px] min-w-[64px] rounded-lg px-3 text-sm font-semibold',
                period === p.key ? 'bg-white text-brand-900 shadow-sm dark:bg-slate-800 dark:text-white' : 'text-brand-700 dark:text-brand-300')}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? <LoadingState rows={5} /> : error ? <ErrorState message={error} onRetry={() => load()} /> : data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map(k => (
              <div key={k.label} className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-[13px] text-slate-600 dark:text-slate-400">{k.label}</span>
                <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{k.value}</span>
                <span className={cn('text-[13px]',
                  k.tone === 'up' && 'font-semibold text-emerald-700 dark:text-emerald-400',
                  k.tone === 'down' && 'font-semibold text-red-700 dark:text-red-400',
                  k.tone === 'forecast' && 'text-amber-800 dark:text-amber-300',
                  k.tone === 'muted' && 'text-slate-600 dark:text-slate-400')}>{k.note}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-stretch gap-4">
            <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">{name.label} by {data.period}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-[3px] w-5 rounded bg-brand-600" />Actual</span>
                  <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="w-5 border-t-[3px] border-dashed border-amber-600" />AI forecast</span>
                  <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-5 rounded bg-amber-200" />Likely range</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={showEarlier} onChange={e => setShowEarlier(e.target.checked)} className="h-4 w-4 accent-brand-600" />
                    What the forecast said earlier
                  </label>
                </div>
              </div>

              <div role="img" aria-label={`${name.label} by ${data.period}, recorded figures followed by the forecast with its likely range`} className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={rows} margin={{ top: 16, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid stroke="#eef0f4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#e5e7eb' }} minTickGap={12} />
                    <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} axisLine={false} width={64} tickFormatter={v => fmt(v)} />
                    {firstFuture && lastLabel && <ReferenceArea x1={firstFuture} x2={lastLabel} fill="#fffbeb" fillOpacity={1} />}
                    {firstFuture && <ReferenceLine x={firstFuture} stroke="#9ca3af" strokeDasharray="3 3" label={{ value: 'Today', position: 'insideTopLeft', fontSize: 11, fill: '#6b7280' }} />}
                    <Area dataKey="band" stroke="none" fill="#fde68a" fillOpacity={0.75} isAnimationActive={false} connectNulls={false} />
                    {showEarlier && <Line dataKey="earlier" stroke="#6b7280" strokeWidth={1.5} strokeDasharray="2 4" dot={false} isAnimationActive={false} connectNulls />}
                    <Line dataKey="actual" stroke="#4f46e5" strokeWidth={3} dot={{ r: 3 }} isAnimationActive={false} connectNulls={false} />
                    <Line dataKey="forecast" stroke="#d97706" strokeWidth={3} strokeDasharray="7 5" dot={{ r: 3 }} isAnimationActive={false} connectNulls={false} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = (payload[0].payload as Row).point;
                      const title = longLabel(data.period, p.start);
                      if (p.actual != null) {
                        const off = p.earlierForecast != null && p.actual > 0 ? Math.round(Math.abs(p.actual - p.earlierForecast) * 100 / p.actual) : null;
                        return (
                          <div className="rounded-xl bg-slate-900 px-3 py-2 text-white shadow-lg">
                            <p className="text-[13px] font-semibold">{title}</p>
                            <p className="text-[13px]">{fmt(p.actual)} {name.noun}</p>
                            {off != null && <p className="text-xs text-slate-300">The forecast had said {fmt(p.earlierForecast)} (off by {off}%)</p>}
                          </div>
                        );
                      }
                      return (
                        <div className="rounded-xl bg-slate-900 px-3 py-2 text-white shadow-lg">
                          <p className="text-[13px] font-semibold">{title} · forecast</p>
                          <p className="text-[13px]">About {fmt(p.forecast)} {name.noun}</p>
                          {p.low != null && <p className="text-xs text-slate-300">Likely between {fmt(p.low)} and {fmt(p.high)}</p>}
                          {p.isCurrent && <p className="text-xs text-slate-300">So far {fmt(p.soFar)}</p>}
                        </div>
                      );
                    }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">Point at any {data.period} to read its number. The shaded part after Today is the forecast.</p>

              {data.hasForecast && (
                <>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">Coming {unitWord(data.period)}</h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-[13px]">
                      <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-left font-semibold">Period</th>
                          <th scope="col" className="px-3 py-2 text-right font-semibold">Forecast</th>
                          <th scope="col" className="px-3 py-2 text-right font-semibold">Likely range</th>
                          <th scope="col" className="px-3 py-2 text-right font-semibold">Against {LAST[data.period].toLowerCase()}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.points.filter(p => p.forecast != null).slice(0, 7).map(p => {
                          const base = data.lastCompleteValue;
                          const c = base ? Math.round((p.forecast! - base) * 1000 / base) / 10 : null;
                          return (
                            <tr key={p.start} className="border-t border-slate-100 dark:border-slate-800">
                              <th scope="row" className="px-3 py-2 text-left font-medium text-slate-800 dark:text-slate-200">
                                {longLabel(data.period, p.start)}{p.isCurrent && <span className="ml-1 text-slate-500"> (so far {fmt(p.soFar)})</span>}
                              </th>
                              <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-white">{fmt(p.forecast)}</td>
                              <td className="px-3 py-2 text-right text-amber-800 dark:text-amber-300">{fmt(p.low)} to {fmt(p.high)}</td>
                              <td className={cn('px-3 py-2 text-right font-semibold', c == null ? 'text-slate-500' : c >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                                {c == null ? '–' : signed(c)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">How the forecast is made</h3>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                The solid line is what happened. The dashed line is what the forecast expects next, worked out from three things:
              </p>
              {reasons.map(r => (
                <div key={r.n} className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-lg bg-brand-50 text-[13px] font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">{r.n}</span>
                  <div>
                    <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{r.title}</p>
                    <p className="text-[13px] leading-snug text-slate-700 dark:text-slate-300">{r.text}</p>
                  </div>
                </div>
              ))}
              <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-[13px] font-semibold text-slate-900 dark:text-white">How close it has been</p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${accuracy ?? 0}%` }} />
                </div>
                <p className="text-[13px] text-slate-700 dark:text-slate-300">
                  {accuracy != null
                    ? `On average the forecast came within ${data.averageErrorPercent}% of the real number over the last ${data.backtestCount} ${unitWord(data.period, data.backtestCount)}. The grey dotted line shows what it said the day before each one began.`
                    : 'Shown once there is enough history to compare forecasts with what happened.'}
                </p>
              </div>
              {!data.hasForecast && (
                <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] leading-snug text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  There is not enough history to forecast yet. The forecast starts once there are about four weeks of records.
                </p>
              )}
              {data.hasForecast && data.period === 'year' && data.completePeriods < 3 && (
                <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] leading-snug text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  Yearly forecasts need several years of records. Until then, treat the next-year figure as a rough direction only.
                </p>
              )}
              <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">
                Worked out inside 1HMS from this hospital's own appointments, registrations, admissions and payments. No patient details are sent anywhere.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
