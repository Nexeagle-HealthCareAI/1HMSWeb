import React, { useEffect, useMemo, useState } from 'react';
import { addDays, format, startOfDay } from 'date-fns';
import { MoreVertical, Printer, RefreshCw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { AdviseAdmissionSheet } from '@/features/patient/components/AdviseAdmissionSheet';
import type { AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';
import type { PathologyReportReadyDto } from '@/features/pathology/services/pathologyService';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { LabReportReadyBadge } from '../LabReportReadyBadge';
import type { PatientAppointment } from '../DocBoard';
import { CaseTag, PatientLine } from '../todayQueue/QueueRow';
import {
  DOCBOARD_BODY_ROW_CLASS,
  DOCBOARD_CELL_CLASS,
  DOCBOARD_HEADER_ROW_CLASS,
  DOCBOARD_MOBILE_ITEM_CLASS,
  DOCBOARD_TABLE_CLASS,
  DocBoardEmptyState,
  DocBoardTableCard,
  DOCBOARD_AVATAR_CLASS,
  DOCBOARD_AVATAR_TEXT_CLASS,
  DOCBOARD_BADGE_GROUP_CLASS,
  DOCBOARD_CASE_WRAP_CLASS,
  DOCBOARD_DATE_CLASS,
  DOCBOARD_KEBAB_BTN_CLASS,
  DOCBOARD_KEBAB_ICON_CLASS,
  DOCBOARD_MENU_CLASS,
  DOCBOARD_MENU_ITEM_BRAND_CLASS,
  DOCBOARD_MENU_ITEM_DANGER_CLASS,
  DOCBOARD_MENU_ITEM_SLATE_CLASS,
  DOCBOARD_MOBILE_LIST_CLASS,
  DOCBOARD_PATIENT_TEXT_CLASS,
  DOCBOARD_PRINT_BTN_CLASS,
  DOCBOARD_PRINT_ICON_CLASS,
  DocBoardTableHead,
  type DocBoardEmptyIcon,
} from '../shared/DocBoardTable';
import { useUpcoming } from './upcomingData';
import { UPCOMING_NEXT_DAYS, UPCOMING_PAGE_SIZE, type UpcomingRow, type UpcomingWindow } from './upcomingTypes';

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

  const pickWindow = (m: UpcomingWindow) => setWindowMode(m);

  const clampIso = (v: string) => (v < tomorrowIso ? tomorrowIso : v);
  const changeFrom = (v: string) => {
    if (!v) return;
    const f = clampIso(v);
    setRangeFrom(f);
    if (rangeTo < f) setRangeTo(f);
  };
  const changeTo = (v: string) => {
    if (!v) return;
    const to = clampIso(v);
    setRangeTo(to);
    if (rangeFrom > to) setRangeFrom(to);
  };

  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const referralAdvised = (r: UpcomingRow) => (r.isMock ? !!r.mockAdmissionAdvised : !!referralsByPatient[r.apt.patientId]);

  // The card counts what the table shows for the chosen dates and the search.
  const list = useMemo(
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

  useEffect(() => {
    setPage(1);
  }, [windowMode, rangeFrom, rangeTo, q]);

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
        icon: 'error' as DocBoardEmptyIcon,
      };
    }
    if (isLoading) return { text: t('common.loading', 'Loading...'), button: null, icon: 'loading' as DocBoardEmptyIcon };
    if (list.length === 0) return { text: emptyText, button: emptyButton, icon: (q ? 'search' : 'calendar') as DocBoardEmptyIcon };
    return null;
  })();

  // ---- row pieces ----
  const statusCell = (r: UpcomingRow) => (
    <div className={DOCBOARD_BADGE_GROUP_CLASS}>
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

  const caseCell = (r: UpcomingRow) => (
    <span className={DOCBOARD_CASE_WRAP_CLASS}>
      <CaseTag apt={r.apt} />
    </span>
  );

  const patientCell = (r: UpcomingRow) => (
    <button
      type="button"
      onClick={() => onOpenPatient(r.apt)}
      className="flex min-w-0 items-center gap-3 text-left hover:opacity-80"
      aria-label={t('docBoard.upcoming.openPatient', { name: nameOf(r.apt), defaultValue: 'Open {{name}}' })}
    >
      <Avatar className={DOCBOARD_AVATAR_CLASS}>
        <AvatarFallback className={DOCBOARD_AVATAR_TEXT_CLASS}>{initialsOf(r.apt)}</AvatarFallback>
      </Avatar>
      <div className={DOCBOARD_PATIENT_TEXT_CLASS}>
        <PatientLine apt={r.apt} />
      </div>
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
            className={DOCBOARD_KEBAB_BTN_CLASS}
            aria-label={t('docBoard.queue.moreActions', { name: nameOf(r.apt), defaultValue: 'More actions for {{name}}' })}
          >
            <MoreVertical className={DOCBOARD_KEBAB_ICON_CLASS} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className={DOCBOARD_MENU_CLASS}>
          <DropdownMenuItem className={DOCBOARD_MENU_ITEM_BRAND_CLASS} onSelect={() => setAdmitFor(r.apt)}>{t('docBoard.upcoming.adviseAdmission', 'Advise admission')}</DropdownMenuItem>
          {canMove && (
            <>
              <DropdownMenuItem className={DOCBOARD_MENU_ITEM_SLATE_CLASS} onSelect={() => onReschedule(r.apt)}>{t('docBoard.upcoming.reschedule', 'Reschedule')}</DropdownMenuItem>
              <DropdownMenuItem className={DOCBOARD_MENU_ITEM_DANGER_CLASS} onSelect={() => onCancel(r.apt)}>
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
      className={DOCBOARD_PRINT_BTN_CLASS}
      disabled={rxDisabled}
      onClick={() => onPreviewRx(r.apt)}
      aria-label={t('docBoard.upcoming.printFor', { name: nameOf(r.apt), defaultValue: 'Print prescription for {{name}}' })}
    >
      <Printer className={DOCBOARD_PRINT_ICON_CLASS} />
      {t('docBoard.upcoming.print', 'Print')}
    </Button>
  );

  const CHIPS: Array<{ value: UpcomingWindow; label: string }> = [
    { value: 'TOMORROW', label: t('docBoard.upcoming.tomorrow', 'Tomorrow') },
    { value: 'NEXT30', label: t('docBoard.upcoming.next30', 'Next 30 days') },
    { value: 'RANGE', label: t('docBoard.upcoming.range', 'Range') },
  ];

  const pageItems = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="space-y-4">
      <Card className="w-full border-2 border-primary bg-primary/5 p-4 text-left sm:w-56" aria-label={t('docBoard.upcoming.cardAll', 'All')}>
        <div className="text-3xl font-bold leading-tight">{list.length}</div>
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t('docBoard.upcoming.cardAll', 'All')}</div>
      </Card>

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
                  on ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-accent hover:text-accent-foreground',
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
      <DocBoardTableCard className="hidden md:block">
        <Table className={DOCBOARD_TABLE_CLASS}>
          <TableHeader>
            <TableRow>
              <DocBoardTableHead>{t('docBoard.upcoming.colPatient', 'Patient')}</DocBoardTableHead>
              <DocBoardTableHead>{t('docBoard.upcoming.colDate', 'Date')}</DocBoardTableHead>
              <DocBoardTableHead>{t('docBoard.upcoming.colStatus', 'Status')}</DocBoardTableHead>
              <DocBoardTableHead>{t('docBoard.upcoming.colCase', 'Case')}</DocBoardTableHead>
              <DocBoardTableHead className="text-center">{t('docBoard.upcoming.colActions', 'Actions')}</DocBoardTableHead>
              <DocBoardTableHead className="text-right">{t('docBoard.upcoming.colPrintRx', 'Print Rx')}</DocBoardTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {messageRow ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <DocBoardEmptyState title={messageRow.text} icon={messageRow.icon} action={messageRow.button} />
                </TableCell>
              </TableRow>
            ) : (
              visible.map((r) => (
                <TableRow key={r.apt.appointmentId} className={DOCBOARD_BODY_ROW_CLASS}>
                  <TableCell className={DOCBOARD_CELL_CLASS}>{patientCell(r)}</TableCell>
                  <TableCell className={`${DOCBOARD_CELL_CLASS} whitespace-nowrap ${DOCBOARD_DATE_CLASS}`}>{dateLabel(r)}</TableCell>
                  <TableCell className={DOCBOARD_CELL_CLASS}>{statusCell(r)}</TableCell>
                  <TableCell className={DOCBOARD_CELL_CLASS}>{caseCell(r)}</TableCell>
                  <TableCell className={`${DOCBOARD_CELL_CLASS} text-center`}>{actionsMenu(r)}</TableCell>
                  <TableCell className={`${DOCBOARD_CELL_CLASS} text-right`}>{printButton(r)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DocBoardTableCard>

      {/* Small screens: one card per appointment */}
      <DocBoardTableCard className="md:hidden">
        {messageRow ? (
          <DocBoardEmptyState title={messageRow.text} icon={messageRow.icon} action={messageRow.button} />
        ) : (
          <div className={DOCBOARD_MOBILE_LIST_CLASS}>
          {visible.map((r) => (
            <div key={r.apt.appointmentId} className={DOCBOARD_MOBILE_ITEM_CLASS}>
              <div className="flex items-start justify-between gap-2">
                {patientCell(r)}
                <span className={`shrink-0 ${DOCBOARD_DATE_CLASS}`}>{dateLabel(r)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {statusCell(r)}
                {caseCell(r)}
              </div>
              <div className="flex items-center justify-end gap-2">
                {printButton(r)}
                {actionsMenu(r)}
              </div>
            </div>
          ))}
          </div>
        )}
      </DocBoardTableCard>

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
