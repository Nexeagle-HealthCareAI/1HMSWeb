import React, { useEffect, useMemo, useState } from 'react';
import { addDays, format, startOfDay } from 'date-fns';
import { MoreHorizontal, Printer, RefreshCw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { AdviseAdmissionSheet } from '@/features/patient/components/AdviseAdmissionSheet';
import type { AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';
import type { PathologyReportReadyDto } from '@/features/pathology/services/pathologyService';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { LabReportReadyBadge } from '../LabReportReadyBadge';
import type { PatientAppointment } from '../DocBoard';
import { CaseTag, PatientLine } from '../todayQueue/QueueRow';
import { useUpcoming } from './upcomingData';
import { UPCOMING_NEXT_DAYS, UPCOMING_PAGE_SIZE, type UpcomingCard, type UpcomingRow, type UpcomingWindow } from './upcomingTypes';

interface UpcomingProps {
  hospitalId: string;
  doctorId: string;
  referralsByPatient: Record<string, AdmissionReferralItem>;
  labReportsByPatient: Record<string, PathologyReportReadyDto[]>;
  rxDisabled: boolean;
  /** Existing board handlers. */
  onOpenPatient: (apt: PatientAppointment) => void;
  onReschedule: (apt: PatientAppointment) => void;
  onCancel: (apt: PatientAppointment) => void;
  onPreviewRx: (apt: PatientAppointment) => void;
}

const ISO = 'yyyy-MM-dd';
// Same rule the board always used: a visit already in consult, at the lab or finished is not moved or cancelled.
const NO_MOVE = ['UNDER_CONSULT', 'LAB_REQUIRED', 'AWAITING_RECONSULT', 'COMPLETED', 'CANCELLED'];

const nameOf = (a: PatientAppointment) => (a.patientFullName || '').split('-')[0].trim();
const initialsOf = (a: PatientAppointment) =>
  nameOf(a)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

export const UpcomingAppointments: React.FC<UpcomingProps> = ({
  hospitalId,
  doctorId,
  referralsByPatient,
  labReportsByPatient,
  rxDisabled,
  onOpenPatient,
  onReschedule,
  onCancel,
  onPreviewRx,
}) => {
  const { t } = useTranslation();

  const tomorrowIso = format(addDays(startOfDay(new Date()), 1), ISO);
  const next30Iso = format(addDays(startOfDay(new Date()), UPCOMING_NEXT_DAYS), ISO);

  const [windowMode, setWindowMode] = useState<UpcomingWindow>('TOMORROW');
  const [rangeFrom, setRangeFrom] = useState(tomorrowIso);
  const [rangeTo, setRangeTo] = useState(next30Iso);
  const [card, setCard] = useState<UpcomingCard>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [admitFor, setAdmitFor] = useState<PatientAppointment | null>(null);

  const range =
    windowMode === 'TOMORROW'
      ? { from: tomorrowIso, to: tomorrowIso }
      : windowMode === 'NEXT30'
        ? { from: tomorrowIso, to: next30Iso }
        : { from: rangeFrom, to: rangeTo };

  const { rows, isLoading, isError, isFetching, refetch } = useUpcoming({
    fromIso: range.from,
    toIso: range.to,
    hospitalId,
    doctorId,
  });

  // Changing the date filter resets the card to All.
  const pickWindow = (m: UpcomingWindow) => {
    setWindowMode(m);
    setCard('all');
  };

  const clampIso = (v: string) => (v < tomorrowIso ? tomorrowIso : v);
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

  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const referralAdvised = (r: UpcomingRow) => (r.isMock ? !!r.mockAdmissionAdvised : !!referralsByPatient[r.apt.patientId]);
  const labReady = (r: UpcomingRow) => (r.isMock ? !!r.mockLabReady : (labReportsByPatient[r.apt.patientId]?.length ?? 0) > 0);

  // Cards count what the table would show for the chosen dates and the search, so the numbers always match the rows.
  // A patient with both tags counts in both cards (they are filters, not a split of All).
  const searched = useMemo(
    () =>
      q
        ? rows.filter(
            (r) =>
              nameOf(r.apt).toLowerCase().includes(q) ||
              r.apt.patientId.toLowerCase().includes(q) ||
              (qDigits.length > 0 && (r.apt.phone || '').replace(/\D/g, '').includes(qDigits)),
          )
        : rows,
    [rows, q, qDigits],
  );
  const counts = useMemo(
    () => ({ all: searched.length, admission: searched.filter(referralAdvised).length, lab: searched.filter(labReady).length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searched, referralsByPatient, labReportsByPatient],
  );
  const list = useMemo(
    () => (card === 'admission' ? searched.filter(referralAdvised) : card === 'lab' ? searched.filter(labReady) : searched),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searched, card, referralsByPatient, labReportsByPatient],
  );

  useEffect(() => {
    setPage(1);
  }, [windowMode, rangeFrom, rangeTo, card, q]);

  const totalPages = Math.max(1, Math.ceil(list.length / UPCOMING_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = list.slice((safePage - 1) * UPCOMING_PAGE_SIZE, safePage * UPCOMING_PAGE_SIZE);

  const dateLabel = (r: UpcomingRow) => format(new Date(`${r.iso}T00:00:00`), 'd MMM');

  // ---- empty states (headers stay, message goes under them) ----
  const viewNext30 = () => {
    setQuery('');
    pickWindow('NEXT30');
  };
  let emptyText = '';
  let emptyButton: { label: string; run: () => void } | null = null;
  if (!isLoading && !isError && list.length === 0) {
    if (q) {
      emptyText = t('docBoard.upcoming.emptySearch', { q: query.trim(), defaultValue: 'No patient found for "{{q}}"' });
      emptyButton = { label: t('docBoard.upcoming.clearSearch', 'Clear search'), run: () => setQuery('') };
    } else if (card !== 'all' && rows.length > 0) {
      emptyText =
        card === 'admission'
          ? t('docBoard.upcoming.emptyAdmission', 'No admission advised appointments')
          : t('docBoard.upcoming.emptyLab', 'No lab report ready appointments');
      emptyButton = { label: t('docBoard.upcoming.showAll', 'Show all'), run: () => setCard('all') };
    } else if (windowMode === 'TOMORROW') {
      emptyText = t('docBoard.upcoming.emptyTomorrow', 'No appointments tomorrow');
      emptyButton = { label: t('docBoard.upcoming.viewNext30', 'View next 30 days'), run: viewNext30 };
    } else if (windowMode === 'NEXT30') {
      emptyText = t('docBoard.upcoming.emptyNext30', 'No appointments in the next 30 days');
    } else {
      emptyText = t('docBoard.upcoming.emptyRange', 'No appointments between these dates');
      emptyButton = { label: t('docBoard.upcoming.viewNext30', 'View next 30 days'), run: viewNext30 };
    }
  }
  const messageRow = (() => {
    if (isError) {
      return {
        text: t('docBoard.upcoming.loadError', 'Could not load upcoming appointments'),
        button: { label: t('common.retry', 'Retry'), run: () => void refetch() },
      };
    }
    if (isLoading) return { text: t('common.loading', 'Loading...'), button: null };
    if (list.length === 0) return { text: emptyText, button: emptyButton };
    return null;
  })();

  // ---- row pieces ----
  const statusCell = (r: UpcomingRow) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {r.apt.finalStatusCode === 'SCHEDULED' && (
        <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-50">{t('docBoard.upcoming.scheduled', 'Scheduled')}</Badge>
      )}
      {r.apt.finalStatusCode !== 'SCHEDULED' && (
        <Badge variant="secondary">{t(`docBoard.statusBadge.${statusKey(r.apt.finalStatusCode)}`, { defaultValue: r.apt.finalStatusCode, status: r.apt.finalStatusCode })}</Badge>
      )}
      {referralAdvised(r) && (
        <Badge className="border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50">{t('docBoard.upcoming.admissionAdvised', 'Admission advised')}</Badge>
      )}
      {r.isMock ? (
        r.mockLabReady && (
          <Badge className="border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-50">{t('docBoard.upcoming.labReady', 'Lab report ready')}</Badge>
        )
      ) : (
        <LabReportReadyBadge reports={labReportsByPatient[r.apt.patientId]} />
      )}
    </div>
  );

  const patientCell = (r: UpcomingRow) => (
    <button
      type="button"
      onClick={() => onOpenPatient(r.apt)}
      className="flex min-w-0 items-center gap-3 text-left hover:opacity-80"
      aria-label={t('docBoard.upcoming.openPatient', { name: nameOf(r.apt), defaultValue: 'Open {{name}}' })}
    >
      <Avatar className="h-10 w-10">
        <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">{initialsOf(r.apt)}</AvatarFallback>
      </Avatar>
      <PatientLine apt={r.apt} />
    </button>
  );

  const actionsMenu = (r: UpcomingRow) => {
    const canMove = !NO_MOVE.includes(r.apt.finalStatusCode);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('docBoard.queue.moreActions', { name: nameOf(r.apt), defaultValue: 'More actions for {{name}}' })}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setAdmitFor(r.apt)}>{t('docBoard.upcoming.adviseAdmission', 'Advise admission')}</DropdownMenuItem>
          {canMove && (
            <>
              <DropdownMenuItem onSelect={() => onReschedule(r.apt)}>{t('docBoard.upcoming.reschedule', 'Reschedule')}</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onCancel(r.apt)}>
                {t('docBoard.upcoming.cancelAppointment', 'Cancel appointment')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const printButton = (r: UpcomingRow) => (
    <Button
      size="sm"
      variant="outline"
      disabled={rxDisabled}
      onClick={() => onPreviewRx(r.apt)}
      aria-label={t('docBoard.upcoming.printFor', { name: nameOf(r.apt), defaultValue: 'Print prescription for {{name}}' })}
    >
      <Printer className="mr-1.5 h-4 w-4" />
      {t('docBoard.upcoming.print', 'Print')}
    </Button>
  );

  const CARDS: Array<{ key: UpcomingCard; label: string; count: number }> = [
    { key: 'all', label: t('docBoard.upcoming.cardAll', 'All'), count: counts.all },
    { key: 'admission', label: t('docBoard.upcoming.cardAdmission', 'Admission advised'), count: counts.admission },
    { key: 'lab', label: t('docBoard.upcoming.cardLab', 'Lab report ready'), count: counts.lab },
  ];
  const CHIPS: Array<{ value: UpcomingWindow; label: string }> = [
    { value: 'TOMORROW', label: t('docBoard.upcoming.tomorrow', 'Tomorrow') },
    { value: 'NEXT30', label: t('docBoard.upcoming.next30', 'Next 30 days') },
    { value: 'RANGE', label: t('docBoard.upcoming.range', 'Range') },
  ];

  const pageItems = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:max-w-2xl sm:grid-cols-3">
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
        <div className="inline-flex rounded-full bg-muted p-1" role="group" aria-label={t('docBoard.upcoming.dateFilter', 'Filter by date')}>
          {CHIPS.map((o) => {
            const on = windowMode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={() => pickWindow(o.value)}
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
        {windowMode === 'RANGE' && (
          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              aria-label={t('docBoard.upcoming.fromDate', 'From date')}
              value={rangeFrom}
              min={tomorrowIso}
              onChange={(e) => changeFrom(e.target.value)}
              className="h-9 w-36 text-xs"
            />
            <span className="text-xs font-semibold text-muted-foreground">{t('docBoard.upcoming.to', 'to')}</span>
            <Input
              type="date"
              aria-label={t('docBoard.upcoming.toDate', 'To date')}
              value={rangeTo}
              min={rangeFrom || tomorrowIso}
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
            placeholder={t('docBoard.upcoming.searchPlaceholder', 'Search name, patient ID or phone')}
            aria-label={t('docBoard.upcoming.searchAria', 'Search upcoming appointments')}
            className="pl-9 pr-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('docBoard.upcoming.clearSearch', 'Clear search')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching} className="font-semibold">
          <RefreshCw className={cn('mr-1.5 h-4 w-4', isFetching && 'animate-spin')} />
          {t('docBoard.upcoming.refresh', 'Refresh')}
        </Button>
      </div>

      {/* Desktop table */}
      <Card className="hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('docBoard.upcoming.colPatient', 'Patient')}</TableHead>
              <TableHead>{t('docBoard.upcoming.colDate', 'Date')}</TableHead>
              <TableHead>{t('docBoard.upcoming.colStatus', 'Status')}</TableHead>
              <TableHead>{t('docBoard.upcoming.colCase', 'Case')}</TableHead>
              <TableHead className="text-center">{t('docBoard.upcoming.colActions', 'Actions')}</TableHead>
              <TableHead className="text-right">{t('docBoard.upcoming.colPrintRx', 'Print Rx')}</TableHead>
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
                <TableRow key={r.apt.appointmentId}>
                  <TableCell>{patientCell(r)}</TableCell>
                  <TableCell className="whitespace-nowrap">{dateLabel(r)}</TableCell>
                  <TableCell>{statusCell(r)}</TableCell>
                  <TableCell><CaseTag apt={r.apt} /></TableCell>
                  <TableCell className="text-center">{actionsMenu(r)}</TableCell>
                  <TableCell className="text-right">{printButton(r)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Small screens: one card per appointment */}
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
            <Card key={r.apt.appointmentId} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                {patientCell(r)}
                <span className="shrink-0 text-sm font-semibold">{dateLabel(r)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {statusCell(r)}
                <CaseTag apt={r.apt} />
              </div>
              <div className="flex items-center justify-end gap-2">
                {printButton(r)}
                {actionsMenu(r)}
              </div>
            </Card>
          ))
        )}
      </div>

      {!messageRow && totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => setPage(Math.max(1, safePage - 1))}
                className={safePage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
              />
            </PaginationItem>
            {pageItems.map((n) => (
              <PaginationItem key={n}>
                <PaginationLink isActive={n === safePage} onClick={() => setPage(n)} className="cursor-pointer">
                  {n}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext
                onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                className={safePage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      {/* One Advise admission sheet for the whole tab, opened from the row menu */}
      <AdviseAdmissionSheet
        hospitalId={hospitalId}
        doctorId={doctorId}
        patientId={admitFor?.patientId ?? ''}
        appointmentId={admitFor?.appointmentId}
        trigger={null}
        open={!!admitFor}
        onOpenChange={(o) => {
          if (!o) setAdmitFor(null);
        }}
      />

      {USE_DOCBOARD_MOCK && (
        <p className="text-xs text-muted-foreground">Mock data (USE_DOCBOARD_MOCK is on). Nothing here comes from the server.</p>
      )}
    </div>
  );
};

function statusKey(code: string) {
  switch (code) {
    case 'VITALS_REQUIRED': return 'vitalsRequired';
    case 'READY': return 'ready';
    case 'UNDER_CONSULT': return 'consulting';
    case 'LAB_REQUIRED': return 'labRequired';
    case 'AWAITING_RECONSULT': return 'reconsult';
    case 'PRE_APPOINTMENT': return 'preAppointment';
    default: return 'default';
  }
}
