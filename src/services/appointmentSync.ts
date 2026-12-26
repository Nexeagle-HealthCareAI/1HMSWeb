import type { Query, QueryClient } from '@tanstack/react-query';

/**
 * Keeps the appointment board and the Doc Board in step.
 *
 * Both boards read appointment lists through React Query. These lists are never kept as fresh:
 * they reload whenever a board is shown, every few seconds while it is open, and as soon as any
 * appointment, visit or prescription change is saved, in this tab or in another tab of this
 * browser. They are also left out of the saved offline copy, so a reload never shows an old list.
 */

/** React Query keys (first element) of every list that shows appointment status. */
export const APPOINTMENT_LIST_KEYS = [
  'appointmentDetails', // appointment board
  'doctorAppointmentDetails', // Doc Board: Today, Upcoming, Past, My practice
  'patientAppointmentDetails', // Patients page
  'upcomingAppointmentDetails', // Patients page, upcoming
  'doctorBookingCounts', // booking tiles
] as const;

/** How often an open board reloads its list, to show changes made on another computer. */
export const APPOINTMENT_POLL_MS = 10_000;

/** Query options for an appointment list: never treated as fresh, reloaded on show and on focus. */
export const liveListOptions = {
  staleTime: 0,
  gcTime: 5 * 60_000,
  refetchOnMount: 'always' as const,
  refetchOnWindowFocus: 'always' as const,
  refetchInterval: APPOINTMENT_POLL_MS,
  refetchIntervalInBackground: false,
};

export const isAppointmentListQuery = (query: Pick<Query, 'queryKey'>) =>
  typeof query.queryKey[0] === 'string' && (APPOINTMENT_LIST_KEYS as readonly string[]).includes(query.queryKey[0]);

// Saves that can change what a board shows: booking, cancelling, rescheduling, check-in, vitals,
// starting or finishing a consult, prescriptions, admission advice, tokens and the queue.
const TOUCHES_APPOINTMENTS = /appointment|prescription|vital|consult|queue|token|check-?in|visit|admission|patient/i;

export const touchesAppointments = (method: string | undefined, url: string | undefined) =>
  !!method && method.toLowerCase() !== 'get' && !!url && TOUCHES_APPOINTMENTS.test(url);

const CHANNEL = 'appointments-changed';
let client: QueryClient | null = null;
let channel: BroadcastChannel | null = null;

const refresh = (qc: QueryClient) =>
  qc.invalidateQueries({ predicate: isAppointmentListQuery, refetchType: 'active' });

/** Called once at start-up with the app's QueryClient. */
export function bindAppointmentSync(qc: QueryClient) {
  client = qc;
  if (channel || typeof BroadcastChannel === 'undefined') return;
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => {
      if (client) void refresh(client);
    };
  } catch {
    channel = null; // not available: the other tab catches up on its next reload
  }
}

/** Something that boards show has changed: reload the open lists here and in other tabs. */
export function appointmentsChanged() {
  if (client) void refresh(client);
  try {
    channel?.postMessage(Date.now());
  } catch {
    /* other tabs catch up on their next reload */
  }
}

/** For tests. */
export function unbindAppointmentSync() {
  channel?.close();
  channel = null;
  client = null;
}
