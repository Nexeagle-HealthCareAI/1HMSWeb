import React from 'react';
import { CalendarClock, CircleCheck, MoreHorizontal, Play, Printer, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { AdmissionStatusBadge } from '@/features/patient/components/AdmissionStatusBadge';
import type { AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';
import type { PathologyReportReadyDto } from '@/features/pathology/services/pathologyService';
import { LabReportReadyBadge } from '../LabReportReadyBadge';
import type { PatientAppointment } from '../DocBoard';
import { consultMinutes, isNotArrived, minutesSince, type QueueGroupKey } from './queueGroups';

/** Everything a row needs from the board; the actions are the board's existing handlers. */
export interface QueueRowContext {
  referralsByPatient: Record<string, AdmissionReferralItem>;
  labReportsByPatient: Record<string, PathologyReportReadyDto[]>;
  paused: ReadonlySet<string>;
  startedAt: Record<string, number>;
  nextId: string | null;
  rxDisabled: boolean;
  onStart: (apt: PatientAppointment) => void;
  onReschedule: (apt: PatientAppointment) => void;
  onCancel: (apt: PatientAppointment) => void;
  onCompleteWithoutRx: (apt: PatientAppointment) => void;
  onPreviewRx: (apt: PatientAppointment) => void;
}

const tokenOf = (a: PatientAppointment) => a.tokenDetails?.tokenNumber || a.token?.tokenNumber || 0;
const nameOf = (a: PatientAppointment) => (a.patientFullName || '').split('-')[0].trim();

const TokenBadge: React.FC<{ apt: PatientAppointment; large?: boolean }> = ({ apt, large }) => (
  <div
    className={cn(
      'flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary',
      large ? 'h-14 w-14 text-2xl' : 'h-9 w-9 text-sm',
    )}
    aria-label="Token"
  >
    {tokenOf(apt) || '-'}
  </div>
);

export const PatientLine: React.FC<{ apt: PatientAppointment }> = ({ apt }) => {
  const { t } = useTranslation();
  const sex = apt.sex ? (apt.sex.toUpperCase().startsWith('M') ? t('docBoard.queue.male', 'Male') : t('docBoard.queue.female', 'Female')) : '';
  const age = apt.ageYears ? `${apt.ageYears} y` : '';
  return (
    <div className="min-w-0">
      <div className="truncate font-semibold">{nameOf(apt)}</div>
      <div className="truncate text-xs text-muted-foreground">
        {[age, sex].filter(Boolean).join(', ')}
        {(age || sex) && ' · '}
        {apt.patientId}
      </div>
    </div>
  );
};

export const CaseTag: React.FC<{ apt: PatientAppointment }> = ({ apt }) => {
  const { t } = useTranslation();
  const isNew = !apt.appointmentType || /^new/i.test(apt.appointmentType);
  return <Badge variant="outline">{isNew ? t('docBoard.queue.caseNew', 'New') : apt.appointmentType}</Badge>;
};

/** Paused, Next, lab report, admission advised, and the reception tags. */
const Tags: React.FC<{ apt: PatientAppointment; group: QueueGroupKey; ctx: QueueRowContext }> = ({ apt, group, ctx }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <CaseTag apt={apt} />
      {group === 'consult' && ctx.paused.has(apt.appointmentId) && (
        <Badge variant="secondary">{t('docBoard.queue.paused', 'Paused')}</Badge>
      )}
      {ctx.nextId === apt.appointmentId && <Badge>{t('docBoard.queue.next', 'Next')}</Badge>}
      {group === 'reception' && (
        <Badge variant="secondary">
          {isNotArrived(apt) ? t('docBoard.queue.notArrived', 'Not arrived') : t('docBoard.queue.vitalsPending', 'Vitals pending')}
        </Badge>
      )}
      <LabReportReadyBadge reports={ctx.labReportsByPatient[apt.patientId]} />
      <AdmissionStatusBadge referral={ctx.referralsByPatient[apt.patientId]} />
    </div>
  );
};

/** D8: Reschedule, Complete without prescription and Cancel live in a labelled menu. */
const MoreMenu: React.FC<{ apt: PatientAppointment; ctx: QueueRowContext }> = ({ apt, ctx }) => {
  const { t } = useTranslation();
  // Same rule as before: a visit already in consult or at the lab is completed, not moved or cancelled.
  const canMove = !['UNDER_CONSULT', 'LAB_REQUIRED', 'AWAITING_RECONSULT'].includes(apt.finalStatusCode);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('docBoard.queue.moreActions', { name: nameOf(apt), defaultValue: 'More actions for {{name}}' })}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canMove && (
          <DropdownMenuItem onSelect={() => ctx.onReschedule(apt)}>
            <CalendarClock className="mr-2 h-4 w-4" />
            {t('docBoard.queue.reschedule', 'Reschedule')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => ctx.onCompleteWithoutRx(apt)}>
          <CircleCheck className="mr-2 h-4 w-4" />
          {t('docBoard.queue.completeWithoutRx', 'Complete without prescription')}
        </DropdownMenuItem>
        {canMove && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => ctx.onCancel(apt)}>
              <X className="mr-2 h-4 w-4" />
              {t('docBoard.queue.cancelVisit', 'Cancel visit')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const startLabel = (group: QueueGroupKey, t: (k: string, d: string) => string) => {
  if (group === 'consult') return t('docBoard.queue.resume', 'Resume');
  if (group === 'lab') return t('docBoard.queue.reconsult', 'Reconsult');
  if (group === 'reception') return t('docBoard.queue.startAnyway', 'Start anyway');
  return t('docBoard.queue.start', 'Start');
};

/** One patient row of a group (D6: a labelled Start button on every row). */
export const QueueRow: React.FC<{ apt: PatientAppointment; group: QueueGroupKey; ctx: QueueRowContext }> = ({ apt, group, ctx }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
      <TokenBadge apt={apt} />
      <div className="min-w-[10rem] flex-1">
        <PatientLine apt={apt} />
      </div>
      <div className="flex-1 min-w-[10rem]">
        <Tags apt={apt} group={group} ctx={ctx} />
      </div>
      <div className="ml-auto flex items-center gap-2">
        {group === 'done' ? (
          <>
            <Badge variant="secondary" className="gap-1">
              <CircleCheck className="h-3 w-3" />
              {t('docBoard.queue.doneChip', 'Done')}
            </Badge>
            <Button variant="outline" size="sm" disabled={ctx.rxDisabled} onClick={() => ctx.onPreviewRx(apt)}>
              <Printer className="mr-1.5 h-4 w-4" />
              {t('docBoard.queue.rx', 'Rx')}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant={group === 'reception' ? 'outline' : 'default'}
              size="sm"
              onClick={() => ctx.onStart(apt)}
            >
              {group !== 'reception' && <Play className="mr-1.5 h-4 w-4" />}
              {startLabel(group, t as (k: string, d: string) => string)}
            </Button>
            <MoreMenu apt={apt} ctx={ctx} />
          </>
        )}
      </div>
    </div>
  );
};

/** D24: the open visit, above everything else. */
export const NowCard: React.FC<{ apt: PatientAppointment; ctx: QueueRowContext }> = ({ apt, ctx }) => {
  const { t } = useTranslation();
  const isPaused = ctx.paused.has(apt.appointmentId);
  return (
    <Card className="flex flex-wrap items-center gap-4 border-2 border-primary p-4">
      <TokenBadge apt={apt} large />
      <div className="min-w-[12rem] flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('docBoard.queue.now', 'Now')} · {isPaused ? t('docBoard.queue.paused', 'Paused') : t('docBoard.queue.inConsult', 'In consult')} ·{' '}
          {t('docBoard.queue.minutes', { count: consultMinutes(apt, ctx.startedAt), defaultValue: '{{count}} min' })}
        </div>
        <div className="text-xl font-bold">{nameOf(apt)}</div>
        <PatientLine apt={apt} />
        <div className="mt-2">
          <Tags apt={apt} group="consult" ctx={ctx} />
        </div>
      </div>
      <Button size="lg" onClick={() => ctx.onStart(apt)}>
        <Play className="mr-2 h-5 w-5" />
        {t('docBoard.queue.resume', 'Resume')}
      </Button>
    </Card>
  );
};

/** D6, D24: the large card when nothing is open, a small row while a visit is open. */
export const NextCard: React.FC<{ apt: PatientAppointment; small: boolean; ctx: QueueRowContext }> = ({ apt, small, ctx }) => {
  const { t } = useTranslation();
  const waiting = t('docBoard.queue.waitingMin', { count: minutesSince(apt.lastStatusAt), defaultValue: 'waiting {{count}} min' });
  if (small) {
    return (
      <Card className="flex flex-wrap items-center gap-3 px-4 py-3">
        <Badge>{t('docBoard.queue.next', 'Next')}</Badge>
        <b>{nameOf(apt)}</b>
        <span className="text-sm text-muted-foreground">{waiting}</span>
        <span className="flex-1" />
        <Button size="sm" onClick={() => ctx.onStart(apt)}>
          <Play className="mr-1.5 h-4 w-4" />
          {t('docBoard.queue.start', 'Start')}
        </Button>
      </Card>
    );
  }
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <TokenBadge apt={apt} large />
      <div className="min-w-[12rem] flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('docBoard.queue.nextPatient', 'Next patient')} · {waiting}
        </div>
        <div className="text-xl font-bold">{nameOf(apt)}</div>
        <PatientLine apt={apt} />
        <div className="mt-2">
          <Tags apt={{ ...apt }} group="waiting" ctx={{ ...ctx, nextId: null }} />
        </div>
      </div>
      <Button size="lg" onClick={() => ctx.onStart(apt)}>
        <Play className="mr-2 h-5 w-5" />
        {t('docBoard.queue.startConsult', 'Start consult')}
      </Button>
    </Card>
  );
};
