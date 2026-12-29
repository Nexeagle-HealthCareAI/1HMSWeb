import React from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart, Calendar, CalendarClock, History, LayoutGrid } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';

export type DocBoardView = 'current' | 'past' | 'future';

interface Props {
  active: DocBoardView;
  views: DocBoardView[];
  /** Greys the tabs out (doctor profile incomplete). */
  disabled?: boolean;
  onOpenMyPractice?: () => void;
  /** My practice is the open view: no queue tab is selected and the My practice button is the solid one. */
  myPracticeOpen?: boolean;
}

const VIEW_ICON: Record<DocBoardView, LucideIcon> = { current: Calendar, past: History, future: CalendarClock };

/**
 * The Doc Board page bar. Same look as the IPD section header (deep-indigo bar, tab strip on a
 * darker track, white selected tab, white action button) so the boards feel like one product.
 * Must be rendered inside the Doc Board's <Tabs>, which owns the selected view.
 */
export const DocBoardHeader: React.FC<Props> = ({ active, views, disabled, onOpenMyPractice, myPracticeOpen }) => {
  const { t } = useTranslation();

  const label = (v: DocBoardView) =>
    v === 'current'
      ? t('docBoard.queue.switchToday', 'Today')
      : v === 'past'
        ? t('docBoard.queue.switchPast', 'Past')
        : t('docBoard.queue.switchUpcoming', 'Upcoming');

  const subtitle =
    active === 'current' || myPracticeOpen
      ? new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      : active === 'past'
        ? t('docBoard.queue.pastTitle', 'Past visits')
        : t('docBoard.queue.upcomingTitle', 'Upcoming');

  return (
    <div className="w-full bg-brand-900 dark:bg-brand-950 rounded-2xl px-3 sm:px-4 py-2.5 text-white shadow-sm">
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-4 gap-y-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:flex-none">
          <LayoutGrid className="h-5 w-5 text-brand-200 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
              {t('docBoard.header.boardTitle', 'Doc Board')}
            </h1>
            <p className="text-[11px] text-brand-200 truncate">{subtitle}</p>
          </div>
        </div>

        <TabsList
          id="appointment-views-nav"
          aria-label={t('docBoard.queue.switchLabel', 'Doc Board view')}
          className={`order-last lg:order-none w-full lg:w-auto lg:flex-1 lg:max-w-md h-auto flex gap-1 p-1 rounded-xl bg-black/20 dark:bg-black/40 ${myPracticeOpen ? 'text-brand-100' : 'text-white'}`}
        >
          {views.map((v) => {
            const Icon = VIEW_ICON[v];
            return (
              <TabsTrigger
                key={v}
                value={v}
                disabled={disabled}
                className={`shrink-0 flex-1 min-h-[40px] px-3 rounded-lg flex items-center justify-center gap-1.5 text-[13px] whitespace-nowrap font-semibold ${myPracticeOpen ? 'text-brand-100' : 'text-white/80'} hover:bg-white/10 hover:text-white data-[state=active]:bg-white data-[state=active]:text-brand-800 data-[state=active]:font-bold data-[state=active]:shadow-sm dark:data-[state=active]:bg-zinc-900 dark:data-[state=active]:text-brand-200`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label(v)}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {onOpenMyPractice && (
          <div className="flex items-center gap-2 shrink-0 lg:ml-auto">
            <button
              type="button"
              onClick={onOpenMyPractice}
              disabled={disabled}
              aria-pressed={!!myPracticeOpen}
              className={
                myPracticeOpen
                  ? 'flex items-center justify-center min-h-[40px] px-4 rounded-xl text-[13px] font-bold bg-white text-brand-800 transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600'
                  : 'flex items-center justify-center min-h-[40px] px-4 rounded-xl text-[13px] font-bold bg-transparent text-white border border-brand-300 hover:bg-white/10 transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600'
              }
            >
              <BarChart className="h-4 w-4 mr-1.5" aria-hidden="true" />
              {t('docBoard.myPractice.title', 'My practice')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
