import type { PatientAppointment } from '../DocBoard';

export type PastOutcome = 'Completed' | 'No show' | 'Cancelled';

export interface PastVisitRow {
  key: string;
  /** Same shape the Today and Upcoming rows use, so the patient block and the Rx preview are shared. */
  apt: PatientAppointment;
  /** yyyy-MM-dd of the visit */
  iso: string;
  outcome: PastOutcome;
  /** true for browser-only mock rows (no real appointment behind them) */
  isMock: boolean;
  mockAdmissionAdvised?: boolean;
  mockLabReady?: boolean;
}

export type PastCard = 'all' | PastOutcome;

export interface PastCounts {
  all: number;
  Completed: number;
  'No show': number;
  Cancelled: number;
}

/** Past visits can be searched or picked for the last 90 days only (D71). */
export const PAST_MAX_DAYS_BACK = 90;
/** Rows shown before "Show 50 more" (D71). */
export const PAST_PAGE_SIZE = 50;
