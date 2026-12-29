import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { bookings, changeFor, type Change, type MetricKey, type Totals } from './myPracticeModel';

interface Props {
  cur: Totals;
  prv: Totals;
  /** False on a first period or when earlier history is incomplete: no change figures at all. */
  showChange: boolean;
  /** "1 Jul to 30 Sep 2026", used in the tooltip. */
  prevRangeText: string;
  metric: MetricKey;
  onMetric: (m: MetricKey) => void;
}

const TONE: Record<Change['tone'], string> = {
  good: 'text-emerald-700',
  bad: 'text-red-700',
  flat: 'text-slate-500',
};

export const StatCards: React.FC<Props> = ({ cur, prv, showChange, prevRangeText, metric, onMetric }) => {
  const { t } = useTranslation();
  const bk = bookings(cur);
  const pbk = bookings(prv);
  const rateOf = (n: number, b: number) => (b ? (n * 100) / b : null);
  const shareOfTreated = (n: number) => (cur.treated ? Math.round((n * 100) / cur.treated) : 0);
  const ofBookings = (n: number) => t('docBoard.myPractice.nOfBookings', '{{n}} of {{b}} bookings', { n, b: bk });

  const cards: Array<{ key: MetricKey; label: string; value: string; base: string; change: Change | null }> = [
    {
      key: 'treated',
      label: t('docBoard.myPractice.treated', 'Patients treated'),
      value: String(cur.treated),
      base: t('docBoard.myPractice.ofBookings', 'of {{b}} bookings', { b: bk }),
      change: changeFor(cur.treated, prv.treated, { upIsGood: true }),
    },
    {
      key: 'new',
      label: t('docBoard.myPractice.new', 'New'),
      value: String(cur.newCount),
      base: t('docBoard.myPractice.pctOfTreated', '{{n}}% of treated', { n: shareOfTreated(cur.newCount) }),
      change: changeFor(cur.newCount, prv.newCount, { upIsGood: true }),
    },
    {
      key: 'returning',
      label: t('docBoard.myPractice.returning', 'Returning'),
      value: String(cur.returning),
      base: t('docBoard.myPractice.pctOfTreated', '{{n}}% of treated', { n: shareOfTreated(cur.returning) }),
      change: changeFor(cur.returning, prv.returning, { upIsGood: true }),
    },
    ...([
      ['noShow', t('docBoard.myPractice.noShow', 'No show'), cur.noShow, prv.noShow],
      ['cancelled', t('docBoard.myPractice.cancelled', 'Cancelled'), cur.cancelled, prv.cancelled],
    ] as const).map(([key, label, n, pn]) => {
      const now = rateOf(n, bk);
      const before = rateOf(pn, pbk);
      return {
        key: key as MetricKey,
        label,
        value: now === null ? '\u2014' : `${Math.round(now * 10) / 10}%`,
        base: ofBookings(n),
        change: now === null || before === null ? null : changeFor(now, before, { points: true, upIsGood: false }),
      };
    }),
  ];

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
      {cards.map((c) => {
        const on = metric === c.key;
        const shown = showChange ? c.change : null;
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={on}
            title={showChange ? t('docBoard.myPractice.changeVs', 'Change compared with {{range}}', { range: prevRangeText }) : t('docBoard.myPractice.noEarlier', 'No earlier data')}
            onClick={() => onMetric(c.key)}
            className={cn(
              'rounded-2xl border-2 px-3.5 py-2 text-left transition-shadow hover:shadow-md',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-600',
              on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white',
            )}
          >
            <div className="text-xs font-semibold text-slate-600">{c.label}</div>
            <div className="flex items-baseline gap-2">
              <span className={cn('text-[22px] font-extrabold leading-tight', on ? 'text-brand-800' : 'text-slate-900')}>{c.value}</span>
              {shown && <span className={cn('text-xs font-bold', TONE[shown.tone])}>{shown.text}</span>}
            </div>
            <div className="text-xs text-slate-600">{c.base}</div>
          </button>
        );
      })}
    </div>
  );
};
