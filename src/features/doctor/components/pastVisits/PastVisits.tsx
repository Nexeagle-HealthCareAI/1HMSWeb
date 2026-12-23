import React, { useEffect, useMemo, useState } from 'react';
import { addDays, differenceInCalendarDays, format, startOfDay, subDays } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { ArrowRight, Calendar as CalendarIcon, Printer, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import type { PatientAppointment } from '../DocBoard';
import { PAST_SEARCH_AVAILABLE, usePastVisits } from './pastVisitsData';
import {
  PAST_MAX_DAYS_BACK,
  PAST_MAX_RANGE_DAYS,
  PAST_PAGE_SIZE,
  type PastOutcome,
  type PastVisitRow,
} from './pastVisitsTypes';

interface PastVisitsProps {
  hospitalId: string;
  doctorId: string;
  doctorName?: string;
  /** Opens the existing prescription preview (with Print) for a completed visit. */
  onPreviewRx: (appointment: PatientAppointment) => void;
  /** Goes to the existing My practice (analytics) view. */
  onOpenMyPractice: () => void;
}

const ISO = 'yyyy-MM-dd';
const OUTCOMES: Array<{ key: PastOutcome; labelKey: string; fallback: string }> = [
  { key: 'Completed', labelKey: 'docBoard.pastVisits.seen', fallback: 'Seen' },
  { key: 'No show', labelKey: 'docBoard.pastVisits.noShow', fallback: 'No show' },
  { key: 'Cancelled', labelKey: 'docBoard.pastVisits.cancelled', fallback: 'Cancelled' },
];

export const PastVisits: React.FC<PastVisitsProps> = ({ hospitalId, doctorId, doctorName, onPreviewRx, onOpenMyPractice }) => {
  const { t } = useTranslation();
  const { toast } = useToast();

  const today = useMemo(() => startOfDay(new Date()), []);
  const yesterday = subDays(today, 1);
  const earliest = subDays(today, PAST_MAX_DAYS_BACK);
  const quickDays = [subDays(today, 3), subDays(today, 2), yesterday];

  const [range, setRange] = useState<{ from: string; to: string }>({ from: format(yesterday, ISO), to: format(yesterday, ISO) });
  const [outcome, setOutcome] = useState<PastOutcome | 'all'>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAST_PAGE_SIZE);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(undefined);

  const searching = PAST_SEARCH_AVAILABLE && query.trim().length > 0;

  const { rows, counts, isLoading, isError, refetch } = usePastVisits({
    fromIso: range.from,
    toIso: range.to,
    query: searching ? query : '',
    hospitalId,
    doctorId,
  });

  const list = useMemo(() => (outcome === 'all' ? rows : rows.filter((r) => r.outcome === outcome)), [rows, outcome]);

  useEffect(() => {
    setShown(PAST_PAGE_SIZE);
  }, [range.from, range.to, outcome, query]);

  const dl = (d: Date) => format(d, 'd MMM');
  const isoToDate = (iso: string) => new Date(`${iso}T00:00:00`);
  const single = range.from === range.to;
  const isQuickDay = single && quickDays.some((d) => format(d, ISO) === range.from);
  const customActive = !searching && !isQuickDay;
  const rangeLabel = single ? dl(isoToDate(range.from)) : `${dl(isoToDate(range.from))} to ${dl(isoToDate(range.to))}`;

  const draftDays = draft?.from ? differenceInCalendarDays(draft.to ?? draft.from, draft.from) + 1 : 0;
  const draftTooLong = draftDays > PAST_MAX_RANGE_DAYS;

  const pickQuickDay = (d: Date) => {
    setQuery('');
    setRange({ from: format(d, ISO), to: format(d, ISO) });
  };

  const applyDraft = () => {
    if (!draft?.from || draftTooLong) return;
    setQuery('');
    setRange({ from: format(draft.from, ISO), to: format(draft.to ?? draft.from, ISO) });
    setPickerOpen(false);
  };

  const openRx = (r: PastVisitRow) => {
    if (r.isMock) {
      toast({ title: t('docBoard.pastVisits.rxMock', 'Preview needs real data (mock rows have no prescription)') });
      return;
    }
    onPreviewRx({
      appointmentId: r.appointmentId,
      patientId: r.patientId,
      patientFullName: r.name,
      doctorName: doctorName || '',
      startAt: r.startAt,
      endAt: r.endAt,
      finalStatusCode: 'COMPLETED',
      appointmentType: r.appointmentType,
    });
  };

  const emptyText = () => {
    if (searching) return t('docBoard.pastVisits.noMatchSearch', 'No visits match this search');
    if (rows.length > 0) return t('docBoard.pastVisits.noMatchFilter', 'No visits match this filter');
    return single
      ? t('docBoard.pastVisits.noVisitsOn', { date: rangeLabel, defaultValue: 'No visits on {{date}}' })
      : t('docBoard.pastVisits.noVisitsRange', { date: rangeLabel, defaultValue: 'No visits from {{date}}' });
  };

  const visible = list.slice(0, shown);

  return (
    <div className="space-y-4">
      {PAST_SEARCH_AVAILABLE && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('docBoard.pastVisits.searchPlaceholder', 'Search name or patient ID')}
            aria-label={t('docBoard.pastVisits.searchAria', 'Search all past visits')}
            className="pl-9"
          />
        </div>
      )}

      {searching ? (
        <div className="flex items-center gap-3 text-sm">
          <span className="font-semibold text-muted-foreground">
            {t('docBoard.pastVisits.searchNote', 'Matches in all past visits, last 90 days')}
          </span>
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setQuery('')}>
            {t('docBoard.pastVisits.clearSearch', 'Clear search')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {quickDays.map((d) => {
            const on = single && range.from === format(d, ISO);
            return (
              <Button
                key={format(d, ISO)}
                size="sm"
                variant={on ? 'default' : 'outline'}
                className="rounded-full"
                aria-pressed={on}
                onClick={() => pickQuickDay(d)}
              >
                {dl(d)}
              </Button>
            );
          })}
          <Popover
            open={pickerOpen}
            onOpenChange={(o) => {
              setPickerOpen(o);
              if (o) setDraft({ from: isoToDate(range.from), to: isoToDate(range.to) });
            }}
          >
            <PopoverTrigger asChild>
              <Button size="sm" variant={customActive ? 'default' : 'outline'} className="rounded-full" aria-pressed={customActive}>
                <CalendarIcon className="h-4 w-4 mr-1.5" />
                {customActive ? rangeLabel : t('docBoard.pastVisits.pickDate', 'Pick a date')}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="range"
                selected={draft}
                onSelect={setDraft}
                defaultMonth={draft?.from ?? yesterday}
                disabled={[{ after: yesterday }, { before: earliest }]}
                max={PAST_MAX_RANGE_DAYS}
              />
              <div className="flex items-center justify-between gap-3 border-t p-3">
                <span className={cn('text-xs', draftTooLong ? 'text-destructive' : 'text-muted-foreground')}>
                  {draftTooLong
                    ? t('docBoard.pastVisits.maxDays', { count: PAST_MAX_RANGE_DAYS, defaultValue: 'Pick up to {{count}} days' })
                    : t('docBoard.pastVisits.pickHint', { count: PAST_MAX_RANGE_DAYS, defaultValue: 'One day or up to {{count}} days, last 90 days' })}
                </span>
                <Button size="sm" disabled={!draft?.from || draftTooLong} onClick={applyDraft}>
                  {t('docBoard.pastVisits.apply', 'Apply')}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onOpenMyPractice}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary hover:underline"
          >
            {t('docBoard.pastVisits.myPractice', 'My practice')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {OUTCOMES.map(({ key, labelKey, fallback }) => {
          const on = outcome === key;
          return (
            <Card
              key={key}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => setOutcome(on ? 'all' : key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOutcome(on ? 'all' : key);
                }
              }}
              className={cn('cursor-pointer p-4 text-left hover:shadow-md', on && 'border-2 border-primary')}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t(labelKey, fallback)}</div>
              <div className="text-3xl font-bold leading-tight">
                {counts[key]}{' '}
                <span className="text-xs font-medium text-muted-foreground">{t('docBoard.pastVisits.patients', 'patients')}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {isError ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          {t('docBoard.pastVisits.loadError', 'Could not load past visits.')}{' '}
          <Button variant="link" size="sm" onClick={() => refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </Card>
      ) : isLoading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">{t('common.loading', 'Loading...')}</Card>
      ) : list.length === 0 ? (
        <Card className="p-8 text-center text-sm font-medium text-muted-foreground">{emptyText()}</Card>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('docBoard.pastVisits.colPatient', 'Patient')}</TableHead>
                <TableHead>{t('docBoard.pastVisits.colDate', 'Date')}</TableHead>
                <TableHead>{t('docBoard.pastVisits.colTime', 'Time')}</TableHead>
                <TableHead>{t('docBoard.pastVisits.colVisit', 'Visit')}</TableHead>
                <TableHead className="text-right">{t('docBoard.pastVisits.colRx', 'Rx')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.age} y, {r.sex} &middot; {r.patientId}
                    </div>
                  </TableCell>
                  <TableCell>{dl(isoToDate(r.iso))}</TableCell>
                  <TableCell>{r.time}</TableCell>
                  <TableCell>
                    {r.outcome === 'Completed' ? (
                      <Badge variant="outline">{r.kase}</Badge>
                    ) : (
                      <Badge variant={r.outcome === 'No show' ? 'destructive' : 'secondary'}>{r.outcome}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.outcome === 'Completed' && (
                      <Button size="sm" variant="outline" onClick={() => openRx(r)}>
                        <Printer className="h-4 w-4 mr-1.5" />
                        {t('docBoard.pastVisits.rx', 'Rx')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-center gap-3 border-t p-3 text-xs text-muted-foreground">
            {list.length > shown ? (
              <>
                <Button size="sm" variant="outline" onClick={() => setShown((n) => n + PAST_PAGE_SIZE)}>
                  {t('docBoard.pastVisits.showMore', { count: PAST_PAGE_SIZE, defaultValue: 'Show {{count}} more' })}
                </Button>
                <span>
                  {t('docBoard.pastVisits.ofShown', { shown, total: list.length, defaultValue: '{{shown}} of {{total}} shown' })}
                </span>
              </>
            ) : (
              <span>{t('docBoard.pastVisits.allShown', { total: list.length, defaultValue: 'All {{total}} shown' })}</span>
            )}
          </div>
        </Card>
      )}
      {USE_DOCBOARD_MOCK && (
        <p className="text-xs text-muted-foreground">Mock data (USE_DOCBOARD_MOCK is on). Nothing here comes from the server.</p>
      )}
    </div>
  );
};
