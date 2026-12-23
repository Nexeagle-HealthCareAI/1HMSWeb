import type { PatientAppointment } from '../DocBoard';

// Today's queue (D4-D6, D22-D26): the doctor's view of the day. Pure functions, no React, so the
// rules can be tested on their own.

export type QueueGroupKey = 'consult' | 'waiting' | 'lab' | 'reception' | 'done';
export type QueueFilter = 'all' | QueueGroupKey;

/** Order the groups are drawn in. */
export const QUEUE_GROUP_ORDER: QueueGroupKey[] = ['consult', 'waiting', 'lab', 'reception', 'done'];

/**
 * Which group a visit belongs to, using the status values that already exist.
 * `started` holds appointments the doctor pressed Start on while the server does not yet move the
 * status on Start (backend-needs.md section 2): they count as In consult. Cancelled visits and any
 * unknown status are not on the board (D22 has no Cancelled filter).
 */
export function groupOf(apt: PatientAppointment, started: ReadonlySet<string> = new Set()): QueueGroupKey | null {
  const status = apt.finalStatusCode;
  if (status === 'COMPLETED') return 'done';
  if (status === 'UNDER_CONSULT') return 'consult';
  if (started.has(apt.appointmentId) && ['READY', 'AWAITING_RECONSULT', 'VITALS_REQUIRED'].includes(status)) return 'consult';
  if (status === 'READY') return 'waiting';
  if (status === 'LAB_REQUIRED' || status === 'AWAITING_RECONSULT') return 'lab';
  // Vitals not recorded yet, or the patient has not arrived (SCHEDULED, PRE_APPOINTMENT).
  if (status === 'VITALS_REQUIRED' || status === 'SCHEDULED' || status === 'PRE_APPOINTMENT') return 'reception';
  return null;
}

/** True when the patient has not reached the clinic yet (shown with a "Not arrived" tag). */
export const isNotArrived = (apt: PatientAppointment) =>
  apt.finalStatusCode === 'SCHEDULED' || apt.finalStatusCode === 'PRE_APPOINTMENT';

const tokenOf = (a: PatientAppointment) => a.tokenDetails?.tokenNumber || a.token?.tokenNumber || 0;

/** Token number first (those without one go last), then booked time. */
export function compareQueue(a: PatientAppointment, b: PatientAppointment): number {
  const ta = tokenOf(a);
  const tb = tokenOf(b);
  if (ta && tb && ta !== tb) return ta - tb;
  if (ta && !tb) return -1;
  if (!ta && tb) return 1;
  return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
}

/** D11: search covers name, patient ID and phone. */
export function matchesQuery(apt: PatientAppointment, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    (apt.patientFullName || '').toLowerCase().includes(q) ||
    (apt.patientId || '').toLowerCase().includes(q) ||
    (apt.phone || '').toLowerCase().includes(q)
  );
}

export interface QueueModel {
  /** Counts on the chips: every visit of the day, whatever the search says. */
  counts: Record<QueueFilter, number>;
  /** Rows of each group after the search. */
  groups: Record<QueueGroupKey, PatientAppointment[]>;
  /** The first waiting patient; the others stay in Waiting (D26). */
  next: PatientAppointment | null;
  /** Cancelled visits left off the board. */
  cancelled: number;
}

export function buildQueue(
  appointments: PatientAppointment[],
  query: string,
  started: ReadonlySet<string> = new Set(),
): QueueModel {
  const groups: Record<QueueGroupKey, PatientAppointment[]> = { consult: [], waiting: [], lab: [], reception: [], done: [] };
  const counts: Record<QueueFilter, number> = { all: 0, consult: 0, waiting: 0, lab: 0, reception: 0, done: 0 };
  let cancelled = 0;

  for (const apt of appointments) {
    if (apt.finalStatusCode === 'CANCELLED') {
      cancelled += 1;
      continue;
    }
    const key = groupOf(apt, started);
    if (!key) continue;
    counts[key] += 1;
    counts.all += 1;
    if (matchesQuery(apt, query)) groups[key].push(apt);
  }

  for (const key of QUEUE_GROUP_ORDER) groups[key].sort(compareQueue);

  // The Next patient is chosen from everyone waiting, not only from the search result.
  const waiting = appointments.filter((a) => groupOf(a, started) === 'waiting').sort(compareQueue);
  return { counts, groups, next: waiting[0] ?? null, cancelled };
}

/** Whole minutes from an ISO time to now; 0 when the time is missing or in the future. */
export function minutesSince(iso: string | undefined | null, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.round((now - t) / 60000));
}

/** Minutes in consult: from the browser's Start mark when there is one, else from the status change. */
export function consultMinutes(apt: PatientAppointment, startedAt: Record<string, number>, now: number = Date.now()): number {
  const started = startedAt[apt.appointmentId];
  return started ? Math.max(0, Math.round((now - started) / 60000)) : minutesSince(apt.lastStatusAt, now);
}
