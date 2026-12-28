import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { MpDropdown, MpToggle } from './MpControls';
import { PERIODS, type PeriodKey } from './myPracticeModel';

interface Props {
  pre: PeriodKey;
  onPeriod: (p: PeriodKey) => void;
  /** Sex, Age group and Area only show when the breakdown data exists (PRACTICE_HAS_BREAKDOWN). */
  showFilters: boolean;
  sex: number; // -1 all, 0 male, 1 female, 2 other
  showOther: boolean;
  onSex: (g: number) => void;
  ages: string[];
  age: number;
  onAge: (a: number) => void;
  areas: string[];
  area: number;
  onArea: (a: number) => void;
  anyFilter: boolean;
  onClear: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  lastSynced: Date | null;
}

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-sm font-semibold text-gray-500">{label}</span>
    {children}
  </div>
);

export const FilterBar: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  const synced = p.lastSynced ? p.lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const syncedText = `${t('docBoard.sync.lastSynced', 'Last synced')} ${synced}`.trim();
  const sexOptions = [
    { value: -1, label: t('docBoard.myPractice.sexAll', 'All') },
    { value: 0, label: t('docBoard.myPractice.male', 'Male') },
    { value: 1, label: t('docBoard.myPractice.female', 'Female') },
    ...(p.showOther || p.sex === 2 ? [{ value: 2, label: t('docBoard.myPractice.other', 'Other') }] : []),
  ];

  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3 rounded-2xl xl:flex-nowrap border border-slate-200 bg-white p-4">
      <Field label={t('docBoard.myPractice.period', 'Period')}>
        <MpToggle
          label={t('docBoard.myPractice.period', 'Period')}
          value={p.pre}
          onChange={p.onPeriod}
          options={PERIODS.map((x) => ({ value: x.key, label: t(`docBoard.myPractice.period_${x.key}`, x.fallback) }))}
        />
      </Field>
      {p.showFilters && (
        <>
          <Field label={t('docBoard.myPractice.sex', 'Sex')}>
            <MpToggle label={t('docBoard.myPractice.sex', 'Sex')} value={p.sex} onChange={p.onSex} options={sexOptions} />
          </Field>
          <Field label={t('docBoard.myPractice.ageGroup', 'Age group')}>
            <MpDropdown
              id="mp-age"
              ariaLabel={t('docBoard.myPractice.ageGroup', 'Age group')}
              allLabel={t('docBoard.myPractice.allAges', 'All ages')}
              items={p.ages}
              value={p.age}
              onChange={p.onAge}
            />
          </Field>
          <Field label={t('docBoard.myPractice.area', 'Area')}>
            <MpDropdown
              id="mp-area"
              ariaLabel={t('docBoard.myPractice.area', 'Area')}
              allLabel={t('docBoard.myPractice.allAreas', 'All areas')}
              items={p.areas}
              value={p.area}
              onChange={p.onArea}
              searchable
              searchHint={t('docBoard.myPractice.areaHint', 'All areas, type to search')}
              noMatch={t('docBoard.myPractice.noArea', 'No area found')}
              className="min-w-[160px]"
            />
          </Field>
          {p.anyFilter && (
            <button
              type="button"
              onClick={p.onClear}
              className="mt-[26px] h-10 rounded-xl px-2 text-sm font-semibold text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {t('docBoard.myPractice.clearFilters', 'Clear filters')}
            </button>
          )}
        </>
      )}
      <button
        type="button"
        onClick={p.onRefresh}
        title={syncedText}
        aria-label={`${t('docBoard.queue.refresh', 'Refresh')}. ${syncedText}`}
        className="ml-auto mt-[26px] flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-100 text-slate-700 hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        <RefreshCw className={cn('h-4 w-4', p.refreshing && 'animate-spin')} aria-hidden="true" />
      </button>
    </div>
  );
};
