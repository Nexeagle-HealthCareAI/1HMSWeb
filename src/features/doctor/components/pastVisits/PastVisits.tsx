import React, { useEffect, useMemo, useState } from 'react';
import { format, startOfDay, subDays } from 'date-fns';
import { Printer, RefreshCw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import type { PatientAppointment } from '../DocBoard';
import { usePastVisits } from './pastVisitsData';
import {
  PAST_MAX_DAYS_BACK,
  PAST_PAGE_SIZE,
  type PastCounts,
  type PastOutcome,
  type PastVisitRow,
} from './pastVisitsTypes';

interface PastVisitsProps {
  hospitalId: string;
  doctorId: string;
  doctorName?: string;
  /** Opens the existing prescription preview (with Print) for a completed visit. */
  onPreviewRx: (appointment: PatientAppointment) => void;
  /** Kept for the caller; My practice is already in the Doc Board header, so it is not repeated here. */
  onOpenMyPractice?: () => void;
}

type DateMode = 'YESTERDAY' | 'ALL' | 'RANGE';

const ISO = 'yyyy-MM-dd';
const SEARCH_MIN_CHARS = 2;
const OUTCOMES: Array<{ key: PastOutcome; labelKey: string; fallback: string }> = [
  { key: 'Completed', labelKey: 'docBoard.pastVisits.seen', fallback: 'Seen' },
  { key: 'No show', labelKey: 'docBoard.pastVisits.noShow', fallback: 'No show' },
  { key: 'Cancelled', labelKey: 'docBoard.pastVisits.cancelled', fallback: 'Cancelled' },
];

export const PastVisits: React.FC<PastVisitsProps> = ({ hospitalId, doctorId, doctorName, onPreviewRx }) => {
  const { t } = useTranslation();
  const { toast } = useToast();

  const today = useMemo(() => startOfDay(new Date()), []);
  const yesterday = subDays(today, 1);
  const earliest = subDays(today, PAST_MAX_DAYS_BACK);
  const yesterdayIso = format(yesterday, ISO);
  const earliestIso = format(earliest, ISO);

  const [dateMode, setDateMode] = useState<DateMode>('YESTERDAY');
  const [rangeFrom, setRangeFrom] = useState(yesterdayIso);
  const [rangeTo, setRangeTo] = useState(yesterdayIso);
  const [outcome, setOutcome] = useState<PastOutcome | 'all'>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAST_PAGE_SIZE);

  // Search looks at the whole last 90 days (not only the picked dates), so a patient is never
  // "missing" just because the pill says Yesterday. It starts after 2 typed characters.
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);
  const searching = debouncedQuery.length >= SEARCH_MIN_CHARS;

  const pillRange =
    dateMode === 'YESTERDAY'
      ? { from: yesterdayIso, to: yesterdayIso }
      : dateMode === 'ALL'
        ? { from: earliestIso, to: yesterdayIso }
        : { from: rangeFrom, to: rangeTo };
  const range = searching ? { from: earliestIso, to: yesterdayIso } : pillRange;

  const { rows, isLoading, isFetching, isError, refetch } = usePastVisits({
    fromIso: range.from,
    toIso: range.to,
    hospitalId,
    doctorId,
  });

  const q = debouncedQuery.toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const searched = useMemo(
    () =>
      searching
        ? rows.filter(
            (r) =>
              r.name.toLowerCase().includes(q) ||
              r.patientId.toLowerCase().includes(q) ||
              (qDigits.length > 0 && r.phone.replace(/\D/g, '').includes(qDigits)),
          )
        : rows,
    [rows, q, qDigits, searching],
  );
  const counts = useMemo<PastCounts>(() => {
    const c: PastCounts = { Completed: 0, 'No show': 0, Cancelled: 0 };
    searched.forEach((r) => {
      c[r.outcome] += 1;
    });
    return c;
  }, [searched]);
  const list = useMemo(() => (outcome === 'all' ? searched : searched.filter((r) => r.outcome === outcome)), [searched, outcome]);

  useEffect(() => {
    setShown(PAST_PAGE_SIZE);
  }, [range.from, range.to, outcome, debouncedQuery]);

  const dl = (d: Date) => format(d, 'd MMM');
  const isoToDate = (iso: string) => new Date(`${iso}T00:00:00`);
  const single = range.from === range.to;
  const rangeLabel = single ? dl(isoToDate(range.from)) : `${dl(isoToDate(range.from))} to ${dl(isoToDate(range.to))}`;

  // An empty or out-of-window date box is clamped into the last 90 days (never today or later).
  const clampIso = (v: string) => (v < earliestIso ? earliestIso : v > yesterdayIso ? yesterdayIso : v);

  const changeFrom = (v: string) => {
    if (!v) return;
    const f = clampIso(v);
    setRangeFrom(f);
    if (rangeTo < f) setRangeTo(f);
  };
  const changeTo = (v: string) => {
    if (!v) return;
    const t = clampIso(v);
    setRangeTo(t);
    if (rangeFrom > t) setRangeFrom(t);
  };

  // Picking a date filter ends the search and goes back to that date view.
  const pickMode = (m: DateMode) => {
    setQuery('');
    setDebouncedQuery('');
    setDateMode(m);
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
    if (searching) {
      return t('docBoard.pastVisits.noMatchSearch', { q: debouncedQuery, defaultValue: 'No visits found in the last 90 days for "{{q}}"' });
    }
    if (rows.length > 0) return t('docBoard.pastVisits.noMatchFilter', 'No visits match this filter');
    if (dateMode === 'ALL') return t('docBoard.pastVisits.noVisitsAll', 'No visits in the last 90 days');
    return single
      ? t('docBoard.pastVisits.noVisitsOn', { date: rangeLabel, defaultValue: 'No visits on {{date}}' })
      : t('docBoard.pastVisits.noVisitsRange', { date: rangeLabel, defaultValue: 'No visits from {{date}}' });
  };

  const visible = list.slice(0, shown);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full bg-muted p-1" role="group" aria-label={t('docBoard.pastVisits.dateFilter', 'Filter by date')}>
          {(
            [
              { value: 'YESTERDAY', key: 'yesterday', fallback: 'Yesterday' },
              { value: 'ALL', key: 'allDates', fallback: 'All' },
              { value: 'RANGE', key: 'range', fallback: 'Range' },
            ] as const
          ).map((o) => {
            const on = !searching && dateMode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={() => pickMode(o.value)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors',
                  on ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-background/60',
                )}
              >
                {t(`docBoard.pastVisits.${o.key}`, o.fallback)}
              </button>
            );
          })}
        </div>
        {dateMode === 'RANGE' && !searching && (
          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              aria-label={t('docBoard.pastVisits.fromDate', 'From date')}
              value={rangeFrom}
              min={earliestIso}
              max={yesterdayIso}
              onChange={(e) => changeFrom(e.target.value)}
              className="h-9 w-36 text-xs"
            />
            <span className="text-xs font-semibold text-muted-foreground">{t('docBoard.pastVisits.to', 'to')}</span>
            <Input
              type="date"
              aria-label={t('docBoard.pastVisits.toDate', 'To date')}
              value={rangeTo}
              min={earliestIso}
              max={yesterdayIso}
              onChange={(e) => changeTo(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
        )}
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('docBoard.pastVisits.searchPlaceholder', 'Search name, patient ID or phone')}
            aria-label={t('docBoard.pastVisits.searchAria', 'Search all past visits')}
            className="pl-9 pr-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDebouncedQuery('');
              }}
              aria-label={t('docBoard.pastVisits.clearSearch', 'Clear search')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="font-semibold">
          <RefreshCw className={cn('mr-1.5 h-4 w-4', isFetching && 'animate-spin')} />
          {t('docBoard.pastVisits.refresh', 'Refresh')}
        </Button>
      </div>

      {searching && (
        <p className="text-sm font-semibold text-muted-foreground">
          {t('docBoard.pastVisits.searchNote', 'Searching all visits, last 90 days')}
        </p>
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
