import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addDays, format, isSameDay } from 'date-fns';
import { CalendarIcon, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';

// Statuses from which the server refuses to move a visit (decision D-03). Same list as the API's AppointmentMoveRules.
const NOT_MOVABLE = ['UNDER_CONSULT', 'LAB_REQUIRED', 'AWAITING_RECONSULT', 'COMPLETED', 'CANCELLED'];

export const canRescheduleStatus = (status?: string | null) => !status || !NOT_MOVABLE.includes(status);

interface Props {
  doctorName: string;
  /** The visit's current start. */
  currentStart: Date;
  statusCode?: string | null;
  /** The date picked for the move, or null when the visit is not being moved. */
  newDate: Date | null;
  onNewDate: (d: Date | null) => void;
  /** Opens with the date choice showing (when the user came from the Reschedule menu item). */
  startOpen?: boolean;
}

/**
 * The "Doctor and date" tile of the Edit window. It shows the visit's doctor (fixed: a wrong doctor is fixed by
 * Cancel and Book again, decision D-32) and its date and time, with a Reschedule button that opens the same date
 * choice as the booking window: Today and the next two days, and a calendar for the rest. The time is not chosen:
 * the server gives the first free time of the day, as it did for the old Reschedule dialog. A move never touches billing:
 * money back means Cancel and Book again (decision D-33).
 */
export const EditDoctorDateTile: React.FC<Props> = ({
  doctorName, currentStart, statusCode, newDate, onNewDate, startOpen = false,
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(startOpen);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const lastDay = addDays(startOfToday, 90);
  const quickDays = [0, 1, 2].map((n) => addDays(startOfToday, n));
  const movable = canRescheduleStatus(statusCode);
  const picked = newDate && !isSameDay(newDate, currentStart) ? newDate : null;
  const pickedOutside = !!newDate && !quickDays.some((d) => isSameDay(d, newDate));

  const cancelReschedule = () => { onNewDate(null); setOpen(false); setCalendarOpen(false); };

  return (
    <div className="flex flex-col gap-3" data-testid="edit-doctor-date-tile">
      <h3 className="font-bold text-base md:text-lg text-foreground dark:text-white flex items-center gap-2">
        <Stethoscope className="h-4 w-4 md:h-5 md:w-5 text-healthcare-primary" />
        {t('bookingPopup.doctorAndDate', { defaultValue: 'Doctor and date' })}
      </h3>

      <p className="font-bold text-base text-foreground dark:text-white">{doctorName}</p>

      <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 dark:bg-white/5 px-4 py-3">
        <span className="text-sm md:text-base font-medium text-foreground dark:text-white">
          {format(currentStart, 'EEE d MMM')} · {format(currentStart, 'h:mm a')}
        </span>
        {!open && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!movable}
            onClick={() => setOpen(true)}
          >
            {t('editTile.reschedule', { defaultValue: 'Reschedule' })}
          </Button>
        )}
      </div>

      {!movable && (
        <p role="alert" className="text-sm rounded-lg border border-red-200 bg-red-50 text-red-800 px-3 py-2">
          {statusCode === 'COMPLETED' || statusCode === 'CANCELLED'
            ? t('editTile.blockedDone', { defaultValue: 'This visit is already finished or cancelled, so it cannot be moved. Please book a new visit instead.' })
            : t('editTile.blockedStarted', { defaultValue: 'The doctor has already started this visit, so it cannot be moved. Please ask the doctor to finish it, or cancel it and book a new visit.' })}
        </p>
      )}

      {open && movable && (
        <div className="space-y-3" data-testid="edit-reschedule-picker">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium dark:text-gray-300">{t('editTile.newDate', { defaultValue: 'New date' })}</Label>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label={t('editTile.newDate', { defaultValue: 'New date' })}>
              {quickDays.map((d, i) => {
                const on = !!newDate && isSameDay(d, newDate);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { onNewDate(d); setCalendarOpen(false); }}
                    className={`min-h-[52px] px-1 rounded-xl border flex flex-col items-center justify-center text-xs transition-colors ${on ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-gray-300 text-foreground hover:border-brand-300 dark:bg-white/5 dark:border-white/10 dark:text-white'}`}
                  >
                    <span className="font-bold">{i === 0 ? t('bookingPopup.today', { defaultValue: 'Today' }) : format(d, 'EEE')}</span>
                    <span>{format(d, 'd MMM')}</span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={calendarOpen}
                aria-pressed={pickedOutside || calendarOpen}
                aria-label={t('bookingPopup.pickDateAria', { defaultValue: 'Pick another date from the calendar' })}
                onClick={() => setCalendarOpen((o) => !o)}
                className={`min-h-[52px] px-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${pickedOutside ? 'bg-brand-600 border-brand-600 text-white' : calendarOpen ? 'bg-brand-50 border-brand-400 text-brand-800 dark:bg-brand-900/30 dark:text-white' : 'bg-white border-gray-300 text-foreground hover:border-brand-300 dark:bg-white/5 dark:border-white/10 dark:text-white'}`}
              >
                <CalendarIcon className="h-4 w-4" />
                <span className="font-bold">{pickedOutside && newDate ? format(newDate, 'EEE d MMM') : t('bookingPopup.pickDate', { defaultValue: 'Pick date' })}</span>
              </button>
            </div>
            {calendarOpen && (
              <div className="rounded-xl border border-border/60 bg-white dark:bg-white/5 p-2">
                <CalendarComponent
                  mode="single"
                  selected={newDate ?? undefined}
                  onSelect={(d) => { if (d) { onNewDate(d); setCalendarOpen(false); } }}
                  disabled={(d) => d < startOfToday || d > lastDay}
                  initialFocus
                  showOutsideDays={false}
                  className="p-1 pointer-events-auto"
                  classNames={{
                    months: 'flex flex-col w-full',
                    month: 'space-y-2 w-full',
                    table: 'w-full border-collapse',
                    head_row: 'flex w-full',
                    head_cell: 'flex-1 text-muted-foreground font-normal text-xs',
                    row: 'flex w-full mt-1',
                    cell: 'flex-1 h-9 text-center text-sm p-0 relative',
                    day: 'h-9 w-full rounded-lg p-0 font-normal text-sm hover:bg-muted aria-selected:opacity-100',
                    day_selected: 'bg-brand-600 text-white hover:bg-brand-600 hover:text-white font-bold',
                    day_today: 'font-bold text-brand-700',
                    day_disabled: 'text-muted-foreground opacity-40 hover:bg-transparent',
                  }}
                />
              </div>
            )}
          </div>

          {picked && (
            <p className="text-sm text-foreground dark:text-white" data-testid="edit-reschedule-summary">
              {t('editTile.summary', {
                date: format(picked, 'EEE d MMM'),
                defaultValue: 'The visit moves to {{date}}. The time is the first free time of that day, shown after saving.',
              })}
            </p>
          )}

          <button type="button" className="text-xs underline text-muted-foreground" onClick={cancelReschedule}>
            {t('editTile.keepDate', { defaultValue: 'Keep the current date' })}
          </button>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {t('editTile.differentDoctor', { defaultValue: 'Different doctor? Cancel and rebook.' })}
      </p>
    </div>
  );
};
