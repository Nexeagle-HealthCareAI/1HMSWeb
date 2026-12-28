import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, XAxis, YAxis } from 'recharts';

export interface TrendPoint {
  label: string;
  /** null = no data yet (before the doctor's first visit): nothing is drawn, not even a zero. */
  now: number | null;
  before: number | null;
}

interface Props {
  title: string;
  rangeText: string;
  /** Previous range text, or null when there is no earlier data to compare. */
  prevText: string | null;
  /** "10 Aug 2026" when the data starts partway through the period. */
  dataSince: string | null;
  data: TrendPoint[];
  /** How many leading points have no data. */
  blankCount: number;
  weekly: boolean;
}

const BRAND = '#4F46E5';
const PREV = '#94A3B8';

/** Y axis: 0, middle, maximum rounded up to a multiple of 4, at least 4. */
const axisMax = (values: Array<number | null>): number => {
  const hi = Math.max(0, ...values.map((v) => v ?? 0));
  return Math.max(4, Math.ceil(hi / 4) * 4);
};

export const TrendChart: React.FC<Props> = ({ title, rangeText, prevText, dataSince, data, blankCount, weekly }) => {
  const { t } = useTranslation();
  const [pickLabel, setPickLabel] = useState<string | null>(null);
  const cmp = prevText !== null;
  const max = axisMax(data.flatMap((d) => [d.now, cmp ? d.before : null]));
  const picked = data.find((d) => d.label === pickLabel && d.now !== null) ?? null;

  const readout = picked
    ? `${weekly ? t('docBoard.myPractice.weekOf', 'Week of') + ' ' : ''}${picked.label}: ${picked.now}${cmp && picked.before !== null ? ` (${t('docBoard.myPractice.previousPeriodLower', 'previous period')} ${picked.before})` : ''}`
    : t('docBoard.myPractice.pointHint', 'Point at or click a dot to see its number');

  const sub = [
    dataSince ? t('docBoard.myPractice.dataSince', 'Data since {{date}}', { date: dataSince }) : rangeText,
    cmp ? `${t('docBoard.myPractice.comparedWith', 'Compared with')} ${prevText}` : t('docBoard.myPractice.noEarlierCompare', 'No earlier data to compare'),
  ].join(' \u00B7 ');

  const renderDot = (p: { cx?: number; cy?: number; payload?: TrendPoint }) => {
    const { cx, cy, payload } = p;
    if (cx == null || cy == null || !payload || payload.now === null) return <g key={payload?.label ?? 'x'} />;
    const on = pickLabel === payload.label;
    const pick = () => setPickLabel(payload.label);
    return (
      <g
        key={payload.label}
        role="button"
        tabIndex={0}
        aria-label={`${payload.label}: ${payload.now}`}
        style={{ cursor: 'pointer' }}
        onMouseEnter={pick}
        onClick={pick}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
      >
        <circle cx={cx} cy={cy} r={12} fill="transparent" />
        <circle cx={cx} cy={cy} r={4.5} fill={on ? BRAND : '#fff'} stroke={BRAND} strokeWidth={2} />
      </g>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-600">{sub}</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-5 bg-brand-600" />{t('docBoard.myPractice.thisPeriod', 'This period')}</span>
          {cmp && <span className="flex items-center gap-1.5"><i className="inline-block h-0 w-5 border-t-2 border-dashed border-slate-400" />{t('docBoard.myPractice.previousPeriod', 'Previous period')}</span>}
        </div>
      </div>
      <p className="mt-2 text-[13px] font-semibold text-brand-800" aria-live="polite">{readout}</p>
      <div className="mt-1 h-[220px] w-full">
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} stroke="#CBD5E1" interval="preserveStartEnd" />
            <YAxis ticks={[0, max / 2, max]} domain={[0, max]} tick={{ fontSize: 11, fill: '#475569' }} stroke="#CBD5E1" width={36} allowDecimals={false} />
            {blankCount > 0 && (
              <ReferenceArea
                x1={data[0].label}
                x2={data[Math.min(blankCount, data.length) - 1].label}
                fill="#F1F5F9"
                fillOpacity={1}
                ifOverflow="visible"
                label={{ value: t('docBoard.myPractice.noDataBefore', 'No data before {{date}}', { date: dataSince ?? '' }), position: 'insideTop', fontSize: 11, fill: '#64748B' }}
              />
            )}
            {cmp && <Line type="linear" dataKey="before" stroke={PREV} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={false} isAnimationActive={false} connectNulls={false} />}
            <Area type="linear" dataKey="now" stroke={BRAND} strokeWidth={2.5} fill={BRAND} fillOpacity={0.1} dot={renderDot} activeDot={false} isAnimationActive={false} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
