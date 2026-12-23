import { useMemo } from 'react';
import { format } from 'date-fns';
import { useDoctorAppointmentDetails } from '../../hooks/useDoctorAppointmentDetails';
import type { DoctorAppointmentDetail } from '../../services/doctorApi';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { mockSearch, mockVisitsForRange } from './pastVisitsMock';
import type { PastCounts, PastOutcome, PastVisitRow } from './pastVisitsTypes';

interface Params {
  fromIso: string;
  toIso: string;
  query: string;
  hospitalId: string;
  doctorId: string;
}

/** Search over 90 days has no server call yet (backend-needs.md), so it exists only with the mock. */
export const PAST_SEARCH_AVAILABLE = USE_DOCBOARD_MOCK;

// D66: Seen = completed, No show = vitals not recorded, Cancelled = cancelled.
// Any other status on a past day (still waiting, in consult...) is none of the three and is left out.
function outcomeOf(statusCode: string): PastOutcome | null {
  if (statusCode === 'COMPLETED') return 'Completed';
  if (statusCode === 'CANCELLED') return 'Cancelled';
  if (statusCode === 'VITALS_REQUIRED') return 'No show';
  return null;
}

function toRow(a: DoctorAppointmentDetail): PastVisitRow | null {
  const outcome = outcomeOf(a.finalStatusCode);
  if (!outcome) return null;
  const start = new Date(a.startAt);
  return {
    key: a.appointmentId,
    appointmentId: a.appointmentId,
    patientId: a.patientId,
    name: (a.patientFullName || '').split('-')[0].trim(),
    age: a.patientAgeYears,
    sex: a.patientSex,
    iso: format(start, 'yyyy-MM-dd'),
    time: format(start, 'HH:mm'),
    startAt: a.startAt,
    endAt: a.endAt,
    kase: /follow/i.test(a.appointmentType || '') ? 'Follow-up' : 'New',
    outcome,
    appointmentType: a.appointmentType ?? null,
    isMock: false,
  };
}

const byDateThenTime = (a: PastVisitRow, b: PastVisitRow) =>
  a.iso === b.iso ? a.time.localeCompare(b.time) : a.iso.localeCompare(b.iso);

export function usePastVisits({ fromIso, toIso, query, hospitalId, doctorId }: Params) {
  const real = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: fromIso,
    endDate: toIso,
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });

  const q = query.trim();

  const rows = useMemo<PastVisitRow[]>(() => {
    if (USE_DOCBOARD_MOCK) {
      return (q ? mockSearch(q) : mockVisitsForRange(fromIso, toIso)).sort(byDateThenTime);
    }
    return (real.data?.items ?? [])
      .map(toRow)
      .filter((r): r is PastVisitRow => r !== null)
      .sort(byDateThenTime);
  }, [q, fromIso, toIso, real.data]);

  const counts = useMemo<PastCounts>(() => {
    const c: PastCounts = { Completed: 0, 'No show': 0, Cancelled: 0 };
    rows.forEach((r) => {
      c[r.outcome] += 1;
    });
    return c;
  }, [rows]);

  return {
    rows,
    counts,
    isLoading: !USE_DOCBOARD_MOCK && real.isLoading,
    isError: !USE_DOCBOARD_MOCK && real.isError,
    refetch: real.refetch,
  };
}
