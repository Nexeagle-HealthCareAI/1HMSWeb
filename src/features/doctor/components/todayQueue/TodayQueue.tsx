import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, RefreshCw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import type { PatientAppointment } from '../DocBoard';
import { PauseAndStartDialog } from './PauseAndStartDialog';
import { NextCard, NowCard, QueueRow, type QueueRowContext } from './QueueRow';
import { QUEUE_GROUP_ORDER, buildQueue, groupOf, type QueueFilter, type QueueGroupKey } from './queueGroups';
import { queueActions, readOpenVisit, useQueueState } from './queueState';

interface TodayQueueProps
  extends Pick<
    QueueRowContext,
    'referralsByPatient' | 'labReportsByPatient' | 'onReschedule' | 'onCancel' | 'onCompleteWithoutRx' | 'onPreviewRx' | 'rxDisabled'
  > {
  /** Today's appointments of this doctor (the board already filters to today). */
  appointments: PatientAppointment[];
  lastUpdateTime: Date;
  onRefresh: () => void;
  /** Opens the consult pad for the visit (the board's existing navigation). */
  onOpenPad: (apt: PatientAppointment) => void;
}

const FILTERS: Array<{ key: QueueFilter; labelKey: string; fallback: string }> = [
  { key: 'all', labelKey: 'docBoard.queue.chipAll', fallback: 'All' },
  { key: 'consult', labelKey: 'docBoard.queue.chipConsult', fallback: 'In consult' },
  { key: 'waiting', labelKey: 'docBoard.queue.chipWaiting', fallback: 'Waiting' },
  { key: 'lab', labelKey: 'docBoard.queue.chipLab', fallback: 'Lab' },
  { key: 'reception', labelKey: 'docBoard.queue.chipReception', fallback: 'With reception' },
  { key: 'done', labelKey: 'docBoard.queue.chipDone', fallback: 'Done' },
];

const GROUPS: Record<QueueGroupKey, { titleKey: string; title: string; noteKey?: string; note?: string; collapsible: boolean; open: boolean }> = {
  consult: { titleKey: 'docBoard.queue.groupConsult', title: 'In consult', collapsible: false, open: true },
  waiting: { titleKey: 'docBoard.queue.groupWaiting', title: 'Waiting', collapsible: false, open: true },
  lab: { titleKey: 'docBoard.queue.groupLab', title: 'Lab and reconsult', noteKey: 'docBoard.queue.noteLab', note: 'Report uploaded, patient is back', collapsible: true, open: true },
  reception: { titleKey: 'docBoard.queue.groupReception', title: 'With reception', noteKey: 'docBoard.queue.noteReception', note: 'Vitals pending', collapsible: true, open: false },
  done: { titleKey: 'docBoard.queue.groupDone', title: 'Done today', collapsible: true, open: false },
};

export const TodayQueue: React.FC<TodayQueueProps> = ({
  appointments,
  lastUpdateTime,
  onRefresh,
  onOpenPad,
  ...rowActions
}) => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [query, setQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<QueueGroupKey, boolean>>({
    consult: true,
    waiting: true,
    lab: GROUPS.lab.open,
    reception: GROUPS.reception.open,
    done: GROUPS.done.open,
  });
  const [pending, setPending] = useState<{ apt: PatientAppointment; other: PatientAppointment } | null>(null);
  const { startedAt, started, paused } = useQueueState();

  // D25: coming back to the board pauses the visit that was open in the pad.
  const openOnArrival = useRef(readOpenVisit());
  useEffect(() => {
    const id = openOnArrival.current;
    if (!id) return;
    const apt = appointments.find((a) => a.appointmentId === id);
    if (apt && groupOf(apt, started) === 'consult') queueActions.pause(id);
    queueActions.setOpen(null);
    // Only once, when the board appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const model = useMemo(() => buildQueue(appointments, query, started), [appointments, query, started]);
  const consultAll = useMemo(
    () => appointments.filter((a) => groupOf(a, started) === 'consult'),
    [appointments, started],
  );

  const begin = (apt: PatientAppointment, pauseOther?: PatientAppointment) => {
    if (pauseOther) queueActions.pause(pauseOther.appointmentId);
    if (groupOf(apt, started) !== 'consult') queueActions.markStarted(apt.appointmentId);
    queueActions.unpause(apt.appointmentId);
    queueActions.setOpen(apt.appointmentId);
    onOpenPad(apt);
  };

  const handleStart = (apt: PatientAppointment) => {
    const other = consultAll.find((c) => c.appointmentId !== apt.appointmentId && !paused.has(c.appointmentId));
    if (other) {
      setPending({ apt, other });
      return;
    }
    begin(apt);
  };

  const ctx: QueueRowContext = {
    ...rowActions,
    paused,
    startedAt,
    nextId: model.next?.appointmentId ?? null,
    onStart: handleStart,
  };

  const searching = query.trim().length > 0;
  const showTopZone = filter === 'all' && !searching;
  const nowList = showTopZone ? model.groups.consult : [];
  const showGroup = (key: QueueGroupKey) => {
    if (key === 'consult') return filter === 'consult' || (filter === 'all' && searching);
    return filter === 'all' || filter === key;
  };
  const visibleRows = QUEUE_GROUP_ORDER.reduce((n, k) => n + (showGroup(k) ? model.groups[k].length : 0), 0) + nowList.length;

  const nameOf = (a: PatientAppointment) => (a.patientFullName || '').split('-')[0].trim();

  const emptyBoard = model.counts.all === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('docBoard.queue.searchPlaceholder', 'Search name, patient ID or phone')}
            aria-label={t('docBoard.queue.searchAria', 'Search patients')}
            className="pl-9 pr-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('docBoard.queue.clearSearch', 'Clear search')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('docBoard.queue.filters', 'Filter the queue')}>
          {FILTERS.map(({ key, labelKey, fallback }) => {
            const on = filter === key;
            return (
              <Button
                key={key}
                size="sm"
                variant={on ? 'default' : 'outline'}
                className="rounded-full"
                aria-pressed={on}
                onClick={() => setFilter(key)}
              >
                {t(labelKey, fallback)} {model.counts[key]}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        <span>
          {t('docBoard.sync.lastSynced')}{' '}
          <span className="font-semibold text-foreground">
            {lastUpdateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </span>
        <Button variant="outline" size="sm" onClick={onRefresh}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          {t('docBoard.queue.refresh', 'Refresh')}
        </Button>
      </div>

      {emptyBoard && !searching ? (
        <Card className="p-8 text-center text-sm font-medium text-muted-foreground">{t('docBoard.empty.current')}</Card>
      ) : (
        <>
          {nowList.map((apt) => (
            <NowCard key={apt.appointmentId} apt={apt} ctx={ctx} />
          ))}

          {showTopZone && model.next && <NextCard apt={model.next} small={nowList.length > 0} ctx={ctx} />}
          {showTopZone && !model.next && nowList.length === 0 && (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              <b className="text-foreground">{t('docBoard.queue.nobodyWaiting', 'Nobody is waiting right now.')}</b>
              <br />
              {model.counts.reception
                ? t('docBoard.queue.receptionHint', {
                    count: model.counts.reception,
                    defaultValue: '{{count}} patient(s) are still with reception for vitals. You can start them early.',
                  })
                : t('docBoard.queue.caughtUp', 'You are all caught up.')}
            </Card>
          )}

          {QUEUE_GROUP_ORDER.filter(showGroup).map((key) => {
            const rows = model.groups[key];
            if (!rows.length) return null;
            const g = GROUPS[key];
            const collapsible = g.collapsible && filter === 'all' && !searching;
            const open = collapsible ? openGroups[key] : true;
            return (
              <section key={key} className="space-y-2">
                <div className="flex items-center gap-3">
                  {collapsible ? (
                    <button
                      type="button"
                      className="flex items-center gap-1.5 text-base font-semibold"
                      aria-expanded={open}
                      onClick={() => setOpenGroups((s) => ({ ...s, [key]: !s[key] }))}
                    >
                      {t(g.titleKey, g.title)} ({rows.length})
                      <ChevronDown className={cn('h-4 w-4 transition-transform', !open && '-rotate-90')} />
                    </button>
                  ) : (
                    <h3 className="text-base font-semibold">
                      {t(g.titleKey, g.title)} ({rows.length})
                    </h3>
                  )}
                  {g.noteKey && <span className="text-xs text-muted-foreground">{t(g.noteKey, g.note)}</span>}
                </div>
                {open && (
                  <Card className="overflow-hidden">
                    {rows.map((apt) => (
                      <QueueRow key={apt.appointmentId} apt={apt} group={key} ctx={ctx} />
                    ))}
                  </Card>
                )}
              </section>
            );
          })}

          {visibleRows === 0 && searching && (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              {t('docBoard.queue.noMatch', { q: query.trim(), defaultValue: 'No patient matches "{{q}}".' })}
            </Card>
          )}
          {visibleRows === 0 && !searching && filter !== 'all' && (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              {t('docBoard.queue.emptyGroup', 'No patients in this group right now.')}
            </Card>
          )}
          {model.cancelled > 0 && (
            <p className="px-1 text-xs text-muted-foreground">
              {t('docBoard.queue.cancelledHidden', { count: model.cancelled, defaultValue: '{{count}} cancelled visit(s) hidden' })}
            </p>
          )}
        </>
      )}

      {USE_DOCBOARD_MOCK && (
        <p className="text-xs text-muted-foreground">
          Mock on (USE_DOCBOARD_MOCK): Start and Pause are remembered in this browser only. The server is not told.
        </p>
      )}

      <PauseAndStartDialog
        open={pending ? { otherName: nameOf(pending.other), nextName: nameOf(pending.apt) } : null}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) begin(pending.apt, pending.other);
          setPending(null);
        }}
      />
    </div>
  );
};
