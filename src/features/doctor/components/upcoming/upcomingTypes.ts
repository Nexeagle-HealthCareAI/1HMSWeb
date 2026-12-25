import type { PatientAppointment } from '../DocBoard';

export type UpcomingWindow = 'TOMORROW' | 'NEXT30' | 'RANGE';
export type UpcomingCard = 'all' | 'admission' | 'lab';

/** One upcoming appointment. The mock flags are only set on browser-only fake rows. */
export interface UpcomingRow {
  apt: PatientAppointment;
  /** yyyy-MM-dd of the visit */
  iso: string;
  isMock: boolean;
  mockAdmissionAdvised?: boolean;
  mockLabReady?: boolean;
}

/** Appointments for the next 30 days at most (the "Next 30 days" chip). */
export const UPCOMING_NEXT_DAYS = 30;
/** Rows per page in the table. */
export const UPCOMING_PAGE_SIZE = 10;
