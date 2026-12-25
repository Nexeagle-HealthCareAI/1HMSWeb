import React, { useEffect, useMemo, useState } from 'react';
import { format, startOfDay, subDays } from 'date-fns';
import { MoreVertical, Printer, RefreshCw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import type { AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';
import type { PathologyReportReadyDto } from '@/features/pathology/services/pathologyService';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { LabReportReadyBadge } from '../LabReportReadyBadge';
import type { PatientAppointment } from '../DocBoard';
import { PatientLine } from '../todayQueue/QueueRow';
import { usePastVisits } from './pastVisitsData';
import {
  PAST_MAX_DAYS_BACK,
  PAST_PAGE_SIZE,
  type PastCard,
  type PastCounts,
  type PastVisitRow,
} from './pastVisitsTypes';

interface PastVisitsProps {
  hospitalId: string;
  doctorId: string;
  doctorName?: string;
  referralsByPatient: Record<string, AdmissionReferralItem>;
  labReportsByPatient: Record<string, PathologyReportReadyDto[]>;
  rxDisabled: boolean;
  /** Existing board handler: opens the patient record. */
  onOpenPatient: (apt: PatientAppointment) => void;
  /** Opens the existing prescription preview (with Print) for a completed visit. */
  onPreviewRx: (appointment: PatientAppointment) => void;
  /** Kept for the caller; My practice is already in the Doc Board header, so it is not repeated here. */
  onOpenMyPractice?: () => void;
}

type DateMode = 'YESTERDAY' | 'ALL' | 'RANGE';

const ISO = 'yyyy-MM-dd';
const SEARCH_MIN_CHARS = 2;

const nameOf = (a: PatientAppointment) => (a.patientFullName || '').split('-')[0].trim();
const initialsOf = (a: PatientAppointment) =>
  nameOf(a)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

export const PastVisits: React.FC<PastVisitsProps> = ({
  hospitalId,
  doctorId,
  doctorName,
  referralsByPatient,
  labReportsByPatient,
  rxDisabled,
  onOpenPatient,
  onPreviewRx,
}) => {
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
  const [card, setCard] = useState<PastCard>('all');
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
              nameOf(r.apt).toLowerCase().includes(q) ||
              r.apt.patientId.toLowerCase().includes(q) ||
              (qDigits.length > 0 && (r.apt.phone || '').replace(/\D/g, '').includes(qDigits)),
          )
        : rows,
    [rows, q, qDigits, searching],
  );
  // Cards count what the table would show for the chosen dates (or the search), so the numbers match the rows.
  const counts = useMemo<PastCounts>(() => {
    const c: PastCounts = { all: searched.length, Completed: 0, 'No show': 0, Cancelled: 0 };
    searched.forEach((r) => {
      c[r.outcome] += 1;
    });
    return c;
  }, [searched]);
  const list = useMemo(() => (card === 'all' ? searched : searched.filter((r) => r.outcome === card)), [searched, card]);

  useEffect(() => {
    setShown(PAST_PAGE_SIZE);
  }, [range.from, range.to, card, debouncedQuery]);

  const isoToDate = (iso: string) => new Date(`${iso}T00:00:00`);
  const dateLabel = (r: PastVisitRow) => format(isoToDate(r.iso), 'd MMM');

  // An empty or out-of-window date box is clamped into the last 90 days (never today or later).
  const clampIso = (v: string) => (v < earliestIso ? earliestIso : v > yesterdayIso ? yesterdayIso : v);

  // Changing the date filter resets the card to All.
  const changeFrom = (v: string) => {
    if (!v) return;
    const f = clampIso(v);
    setRangeFrom(f);
    if (rangeTo < f) setRangeTo(f);
    setCard('all');
  };
  const changeTo = (v: string) => {
    if (!v) return;
    const to = clampIso(v);
    setRangeTo(to);
    if (rangeFrom > to) setRangeFrom(to);
    setCard('all');
  };

  // Picking a date filter ends the search and goes back to that date view.
  const pickMode = (m: DateMode) => {
    setQuery('');
    setDebouncedQuery('');
    setDateMode(m);
    setCard('all');
  };
  const clearSearch = () => {
    setQuery('');
    setDebouncedQuery('');
  };

  const openRx = (r: PastVisitRow) => {
    if (r.isMock) {
      toast({ title: t('docBoard.pastVisits.rxMock', 'Preview needs real data (mock rows have no prescription)') });
      return;
    }
    onPreviewRx({ ...r.apt, doctorName: doctorName || '', finalStatusCode: 'COMPLETED' });
  };

  const referralAdvised = (r: PastVisitRow) => (r.isMock ? !!r.mockAdmissionAdvised : !!referralsByPatient[r.apt.patientId]);

  // ---- empty states (headers stay, message goes under them) ----
  let emptyText = '';
  let emptyButton: { label: string; run: () => void } | null = null;
  if (!isLoading && !isError && list.length === 0) {
    if (searching && searched.length === 0) {
      emptyText = t('docBoard.pastVisits.emptySearch', { q: debouncedQuery, defaultValue: 'No patient found for "{{q}}"' });
      emptyButton = { label: t('docBoard.pastVisits.clearSearch', 'Clear search'), run: clearSearch };
    } else if (card !== 'all' && searched.length > 0) {
      emptyText =
        card === 'Completed'
          ? t('docBoard.pastVisits.emptySeen', 'No seen visits')
          : card === 'No show'
            ? t('docBoard.pastVisits.emptyNoShow', 'No no-show visits')
            : t('docBoard.pastVisits.emptyCancelled', 'No cancelled visits');
      emptyButton = { label: t('docBoard.pastVisits.showAll', 'Show all'), run: () => setCard('all') };
    } else if (dateMode === 'YESTERDAY') {
      emptyText = t('docBoard.pastVisits.emptyYesterday', 'No visits yesterday');
      emptyButton = { label: t('docBoard.pastVisits.viewAll', 'View all'), run: () => pickMode('ALL') };
    } else if (dateMode === 'RANGE') {
      emptyText = t('docBoard.pastVisits.emptyRange', 'No visits between these dates');
      emptyButton = { label: t('docBoard.pastVisits.viewAll', 'View all'), run: () => pickMode('ALL') };
    } else {
      emptyText = t('docBoard.pastVisits.emptyNone', 'No past visits yet');
    }
  }
  // A failed request only ever shows the error, never a "no visits" message.
  const messageRow = (() => {
    if (isError) {
      return {
        text: t('docBoard.pastVisits.loadError', 'Could not load past visits'),
        button: { label: t('common.retry', 'Retry'), run: () => void refetch() },
      };
    }
    if (isLoading) return { text: t('common.loading', 'Loading...'), button: null };
    if (list.length === 0) return { text: emptyText, button: emptyButton };
    return null;
  })();

  const visible = list.slice(0, shown);

  // ---- row pieces ----
  const patientCell = (r: PastVisitRow) => (
    <button
      type="button"
      onClick={() => onOpenPatient(r.apt)}
      className="flex min-w-0 items-center gap-3 text-left hover:opacity-80"
      aria-label={t('docBoard.pastVisits.openPatientAria', { name: nameOf(r.apt), defaultValue: 'Open {{name}}' })}
    >
      <Avatar className="h-10 w-10">
        <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">{initialsOf(r.apt)}</AvatarFallback>
      </Avatar>
      <PatientLine apt={r.apt} />
    </button>
  );

  // New, or Follow-up for every other appointment type (Follow-up, Old/Fee, Old/Free).
  const caseCell = (r: PastVisitRow) => {
    const type = r.apt.appointmentType;
    const isNew = !type || /^new/i.test(type);
    return <Badge variant="outline">{isNew ? t('docBoard.pastVisits.caseNew', 'New') : t('docBoard.pastVisits.caseFollowUp', 'Follow-up')}</Badge>;
  };

  const statusCell = (r: PastVisitRow) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {r.outcome === 'Completed' && (
        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">{t('docBoard.pastVisits.seen', 'Seen')}</Badge>
      )}
      {r.outcome === 'No show' && <Badge variant="destructive">{t('docBoard.pastVisits.noShow', 'No show')}</Badge>}
      {r.outcome === 'Cancelled' && <Badge variant="secondary">{t('docBoard.pastVisits.cancelled', 'Cancelled')}</Badge>}
      {referralAdvised(r) && (
        <Badge className="border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50">{t('docBoard.pastVisits.admissionAdvised', 'Admission advised')}</Badge>
      )}
      {r.isMock ? (
        r.mockLabReady && (
          <Badge className="border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-50">{t('docBoard.pastVisits.labReady', 'Lab report ready')}</Badge>
        )
      ) : (
        <LabReportReadyBadge reports={labReportsByPatient[r.apt.patientId]} />
      )}
    </div>
  );

  const actionsMenu = (r: PastVisitRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('docBoard.queue.moreActions', { name: nameOf(r.apt), defaultValue: 'More actions for {{name}}' })}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onOpenPatient(r.apt)}>{t('docBoard.pastVisits.openPatient', 'Open patient')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const printCell = (r: PastVisitRow) =>
    r.outcome === 'Completed' ? (
      <Button
        size="sm"
        variant="outline"
        disabled={rxDisabled}
        onClick={() => openRx(r)}
        aria-label={t('docBoard.pastVisits.printFor', { name: nameOf(r.apt), defaultValue: 'Print prescription for {{name}}' })}
      >
        <Printer className="mr-1.5 h-4 w-4" />
        {t('docBoard.pastVisits.print', 'Print')}
      </Button>
    ) : (
      <span className="text-muted-foreground" aria-label={t('docBoard.pastVisits.noRx', 'No prescription')}>
        -
      </span>
    );

  const CARDS: Array<{ key: PastCard; label: string; count: number }> = [
    { key: 'all', label: t('docBoard.pastVisits.cardAll', 'All'), count: counts.all },
    { key: 'Completed', label: t('docBoard.pastVisits.seen', 'Seen'), count: counts.Completed },
    { key: 'No show', label: t('docBoard.pastVisits.noShow', 'No show'), count: counts['No show'] },
    { key: 'Cancelled', label: t('docBoard.pastVisits.cancelled', 'Cancelled'), count: counts.Cancelled },
  ];
  const CHIPS: Array<{ value: DateMode; label: string }> = [
    { value: 'YESTERDAY', label: t('docBoard.pastVisits.yesterday', 'Yesterday') },
    { value: 'ALL', label: t('docBoard.pastVisits.allDates', 'All') },
    { value: 'RANGE', label: t('docBoard.pastVisits.range', 'Range') },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:max-w-3xl sm:grid-cols-4">
        {CARDS.map((c) => {
          const on = card === c.key;
          return (
            <Card
              key={c.key}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => setCard(c.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setCard(c.key);
                }
              }}
              className={cn('cursor-pointer p-4 text-left hover:shadow-md', on && 'border-2 border-primary bg-primary/5')}
            >
              <div className="text-3xl font-bold leading-tight">{c.count}</div>
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{c.label}</div>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full bg-muted p-1" role="group" aria-label={t('docBoard.pastVisits.dateFilter', 'Filter by date')}>
          {CHIPS.map((o) => {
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
                {o.label}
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
              onClick={clearSearch}
              aria-label={t('docBoard.pastVisits.clearSearch', 'Clear search')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching} className="font-semibold">
          <RefreshCw className={cn('mr-1.5 h-4 w-4', isFetching && 'animate-spin')} />
          {t('docBoard.pastVisits.refresh', 'Refresh')}
        </Button>
      </div>

      {searching && (
        <p className="text-sm font-semibold text-muted-foreground">
          {t('docBoard.pastVisits.searchNote', 'Searching all visits, last 90 days')}
        </p>
      )}

      {/* Desktop table */}
      <Card className="hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('docBoard.pastVisits.colPatient', 'Patient')}</TableHead>
              <TableHead>{t('docBoard.pastVisits.colLastVisit', 'Last visit')}</TableHead>
              <TableHead>{t('docBoard.pastVisits.colCase', 'Case')}</TableHead>
              <TableHead>{t('docBoard.pastVisits.colStatus', 'Status')}</TableHead>
              <TableHead className="text-center">{t('docBoard.pastVisits.colActions', 'Actions')}</TableHead>
              <TableHead className="text-right">{t('docBoard.pastVisits.colPrintRx', 'Print Rx')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {messageRow ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-10 text-center">
                  <p className="text-sm font-medium text-muted-foreground">{messageRow.text}</p>
                  {messageRow.button && (
                    <Button variant="outline" size="sm" className="mt-3" onClick={messageRow.button.run}>
                      {messageRow.button.label}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              visible.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>{patientCell(r)}</TableCell>
                  <TableCell className="whitespace-nowrap">{dateLabel(r)}</TableCell>
                  <TableCell>{caseCell(r)}</TableCell>
                  <TableCell>{statusCell(r)}</TableCell>
                  <TableCell className="text-center">{actionsMenu(r)}</TableCell>
                  <TableCell className="text-right">{printCell(r)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Small screens: one card per visit */}
      <div className="space-y-3 md:hidden">
        {messageRow ? (
          <Card className="p-6 text-center">
            <p className="text-sm font-medium text-muted-foreground">{messageRow.text}</p>
            {messageRow.button && (
              <Button variant="outline" size="sm" className="mt-3" onClick={messageRow.button.run}>
                {messageRow.button.label}
              </Button>
            )}
          </Card>
        ) : (
          visible.map((r) => (
            <Card key={r.key} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                {patientCell(r)}
                <span className="shrink-0 text-sm font-semibold">{dateLabel(r)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {statusCell(r)}
                {caseCell(r)}
              </div>
              <div className="flex items-center justify-end gap-2">
                {printCell(r)}
                {actionsMenu(r)}
              </div>
            </Card>
          ))
        )}
      </div>

      {!messageRow && (
        <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
          {list.length > shown ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setShown((n) => n + PAST_PAGE_SIZE)}>
                {t('docBoard.pastVisits.showMore', { count: PAST_PAGE_SIZE, defaultValue: 'Show {{count}} more' })}
              </Button>
              <span>{t('docBoard.pastVisits.ofShown', { shown, total: list.length, defaultValue: '{{shown}} of {{total}} shown' })}</span>
            </>
          ) : (
            <span>{t('docBoard.pastVisits.allShown', { total: list.length, defaultValue: 'All {{total}} shown' })}</span>
          )}
        </div>
      )}

      {USE_DOCBOARD_MOCK && (
        <p className="text-xs text-muted-foreground">Mock data (USE_DOCBOARD_MOCK is on). Nothing here comes from the server.</p>
      )}
    </div>
  );
};
