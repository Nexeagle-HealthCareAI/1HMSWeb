import { compareQueue } from '@/features/doctor/components/todayQueue/queueGroups';
import type { PatientAppointment } from '@/features/doctor/components/DocBoard';

// "Complete and next patient" (D19): the next patient is the first one waiting (status READY) in
// today's queue order (token, then booked time), leaving out the visit just completed (D26).
export function pickNextWaiting<T extends { appointmentId: string; finalStatusCode: string }>(
  items: readonly T[],
  currentAppointmentId?: string,
): T | null {
  const waiting = items.filter(
    (a) => a.finalStatusCode === 'READY' && a.appointmentId !== currentAppointmentId,
  );
  if (!waiting.length) return null;
  return [...waiting].sort((a, b) => compareQueue(a as unknown as PatientAppointment, b as unknown as PatientAppointment))[0];
}

/** Same URL the board's Start button opens (DocBoard.handlePatientIdClick). */
export function consultUrl(a: { patientId: string; appointmentId?: string; startAt?: string }): string {
  const appointmentParam = a.appointmentId ? `&appointmentId=${encodeURIComponent(a.appointmentId)}` : '';
  const dateParam = a.startAt ? `&appointmentDate=${encodeURIComponent(a.startAt)}` : '';
  return `/patient/new?patientId=${encodeURIComponent(a.patientId)}${appointmentParam}${dateParam}`;
}
