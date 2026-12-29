import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Breakdowns } from './Breakdowns';
import { EmptyCard } from './EmptyStates';
import { FilterBar } from './FilterBar';
import { StatCards } from './StatCards';
import { TrendChart } from './TrendChart';
import { PRACTICE_HAS_BREAKDOWN, useMyPractice } from './myPracticeData';
import { MOCK_AGES, MOCK_GENDERS, MOCK_REGIONS } from './myPracticeMock';
import {
  bookings, buildBuckets, countFor, DEFAULT_PERIOD, granularityFor, metricSeries, NO_SELECTION, periodRange, previousRange,
  rangeDays, totalsFor, type MetricKey, type PeriodKey, type Selection,
} from './myPracticeModel';

interface Props {
  hospitalId: string;
  doctorId: string;
  /** Opens the Today view (the new doctor screen button). */
  onGoToToday?: () => void;
}

const AREA_NAMES = MOCK_REGIONS.map((r) => r[0] as string);
const GENDER_NAMES = MOCK_GENDERS.map((r) => r[0] as string);
const AGE_NAMES = MOCK_AGES.map((r) => r[0] as string);
const fy = (d: Date) => format(d, 'd MMM yyyy');
const rangeText = (a: Date, b: Date) => (a.getFullYear() === b.getFullYear() ? `${format(a, 'd MMM')} to ${fy(b)}` : `${fy(a)} to ${fy(b)}`);
const CHART_TITLE: Record<MetricKey, [string, string]> = {
  treated: ['chart_treated', 'Patients treated'],
  new: ['chart_new', 'New patients'],
  returning: ['chart_returning', 'Returning patients'],
  noShow: ['chart_noShow', 'No shows'],
  cancelled: ['chart_cancelled', 'Cancellations'],
};

export const MyPractice: React.FC<Props> = ({ hospitalId, doctorId, onGoToToday }) => {
  const { t } = useTranslation();
  const [pre, setPre] = useState<PeriodKey>(DEFAULT_PERIOD);
  const [lastSynced, setLastSynced] = useState<Date | null>(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [sel, setSel] = useState<Selection>(NO_SELECTION);
  const [metric, setMetric] = useState<MetricKey>('treated');
  const { provider, comparable, dataSince, hasEverVisit, isLoading, isError, refetch } = useMyPractice({ pre, hospitalId, doctorId });

  const cmp = comparable;
  const today = useMemo(() => new Date(), []);
  const [from, to] = periodRange(pre, today);
  const [pFrom, pTo] = previousRange(pre, today);
  const gran = granularityFor(from, to);
  const buckets = useMemo(() => buildBuckets(from, to, gran), [pre, gran]); // eslint-disable-line react-hooks/exhaustive-deps
  const pBuckets = useMemo(() => buildBuckets(pFrom, pTo, gran), [pre, gran]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => rangeDays(from, to), [pre]); // eslint-disable-line react-hooks/exhaustive-deps
  const pDays = useMemo(() => rangeDays(pFrom, pTo), [pre]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = totalsFor(days, provider, sel);
  const prv = totalsFor(pDays, provider, sel);
  const curAll = totalsFor(days, provider, NO_SELECTION);
  const trend = metricSeries(buckets, provider, sel, metric);
  const ptrend = metricSeries(pBuckets, provider, sel, metric);

  // Spec 4.2: the axis keeps the whole period; points before the first visit are blank, not zero.
  const blankCount = dataSince
    ? buckets.filter((b) => b.days.length > 0 && b.days[b.days.length - 1] < dataSince).length
    : 0;
  const chartData = buckets.map((b, i) => ({ label: b.label, now: i < blankCount ? null : trend[i], before: ptrend[i] ?? null }));

  const active = sel.region >= 0 || sel.gender >= 0 || sel.age >= 0;
  const hasOther = countFor(days, provider, { ...sel, gender: 2 }) > 0;
  const clear = () => setSel(NO_SELECTION);
  const filterText = [sel.gender >= 0 && GENDER_NAMES[sel.gender], sel.age >= 0 && AGE_NAMES[sel.age], sel.region >= 0 && AREA_NAMES[sel.region]]
    .filter(Boolean).join(', ');
  const [titleKey, titleDefault] = CHART_TITLE[metric];
  const unit = gran === 'weekly' ? t('docBoard.myPractice.week', 'week') : t('docBoard.myPractice.month', 'month');
  const chartTitle = `${t(`docBoard.myPractice.${titleKey}`, titleDefault)} ${t('docBoard.myPractice.per', 'per')} ${unit}${filterText ? `, ${filterText}` : ''}`;

  const onRefresh = async () => {
    setRefreshing(true);
    try { await refetch(); } finally { setRefreshing(false); setLastSynced(new Date()); }
  };

  const noVisitsInPeriod = bookings(curAll) === 0;
  const noMatch = active && bookings(cur) === 0;

  return (
    <div className="space-y-4">
      <FilterBar
        pre={pre}
        onPeriod={setPre}
        showFilters={PRACTICE_HAS_BREAKDOWN && hasEverVisit}
        sex={sel.gender}
        showOther={hasOther}
        onSex={(g) => setSel((s) => ({ ...s, gender: s.gender === g ? -1 : g }))}
        ages={AGE_NAMES}
        age={sel.age}
        onAge={(a) => setSel((s) => ({ ...s, age: a }))}
        areas={AREA_NAMES}
        area={sel.region}
        onArea={(i) => setSel((s) => ({ ...s, region: i }))}
        anyFilter={active}
        onClear={clear}
        onRefresh={onRefresh}
        refreshing={refreshing}
        lastSynced={lastSynced}
      />

      {isError ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          {t('docBoard.myPractice.error', 'Could not load your practice numbers.')}{' '}
          <Button size="sm" variant="outline" onClick={() => refetch()}>{t('common.retry', 'Retry')}</Button>
        </div>
      ) : isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-muted-foreground">{t('common.loading', 'Loading...')}</div>
      ) : !hasEverVisit ? (
        <EmptyCard
          title={t('docBoard.myPractice.newDoctorTitle', 'No patients seen yet')}
          message={t('docBoard.myPractice.newDoctorMsg', 'Your numbers will appear here after your first completed visit.')}
          action={onGoToToday ? { label: t('docBoard.myPractice.goToday', "Go to today's queue"), onClick: onGoToToday } : undefined}
        />
      ) : noVisitsInPeriod ? (
        <EmptyCard title={t('docBoard.myPractice.noVisits', 'No visits in this period')} />
      ) : (
        <>
          <StatCards
            cur={cur}
            prv={prv}
            showChange={cmp}
            prevRangeText={rangeText(pFrom, pTo)}
            metric={metric}
            onMetric={setMetric}
          />
          {noMatch ? (
            <EmptyCard
              title={t('docBoard.myPractice.noMatch', 'No patients match these filters')}
              action={{ label: t('docBoard.myPractice.clearFilters', 'Clear filters'), onClick: clear }}
            />
          ) : (
            <>
              <TrendChart
                title={chartTitle}
                rangeText={rangeText(from, to)}
                prevText={cmp ? rangeText(pFrom, pTo) : null}
                dataSince={dataSince ? fy(dataSince) : null}
                data={chartData}
                blankCount={blankCount}
                weekly={gran === 'weekly'}
              />
              {PRACTICE_HAS_BREAKDOWN && (
                <Breakdowns
                  days={days}
                  provider={provider}
                  sel={sel}
                  onSel={setSel}
                  areaNames={AREA_NAMES}
                  genderNames={GENDER_NAMES}
                  ageNames={AGE_NAMES}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
