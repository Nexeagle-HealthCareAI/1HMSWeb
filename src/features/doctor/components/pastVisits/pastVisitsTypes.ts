export type PastOutcome = 'Completed' | 'No show' | 'Cancelled';

export interface PastVisitRow {
  key: string;
  appointmentId: string;
  patientId: string;
  name: string;
  age: number;
  sex: string;
  /** yyyy-MM-dd of the visit */
  iso: string;
  /** HH:mm */
  time: string;
  startAt: string;
  endAt: string;
  kase: 'New' | 'Follow-up';
  outcome: PastOutcome;
  appointmentType: string | null;
  /** true for browser-only mock rows (no real appointment behind them) */
  isMock: boolean;
}

export interface PastCounts {
  Completed: number;
  'No show': number;
  Cancelled: number;
}

/** Past visits can be searched or picked for the last 90 days only (D71). */
export const PAST_MAX_DAYS_BACK = 90;
/** A picked range is one day up to 7 days (D71). */
export const PAST_MAX_RANGE_DAYS = 7;
/** Rows shown before "Show 50 more" (D71). */
export const PAST_PAGE_SIZE = 50;
