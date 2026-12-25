import { useMemo } from 'react';
import { format } from 'date-fns';
import { useDoctorAppointmentDetails } from '../../hooks/useDoctorAppointmentDetails';
import type { DoctorAppointmentDetail } from '../../services/doctorApi';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { mockVisitsForRange } from './pastVisitsMock';
import type { PatientAppointment } from '../DocBoard';
import type { PastOutcome, PastVisitRow } from './pastVisitsTypes';

interface Params {
  fromIso: string;
  toIso: string;
  hospitalId: string;
  doctorId: string;
}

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
  const apt: PatientAppointment = {
    appointmentId: a.appointmentId,
    patientFullName: a.patientFullName,
    patientId: a.patientId,
    doctorName: '',
    tokenDetails: { tokenNumber: a.tokenDetails?.tokenNumber || 0 },
    startAt: a.startAt,
    endAt: a.endAt,
    finalStatusCode: a.finalStatusCode as PatientAppointment['finalStatusCode'],
    appointmentType: a.appointmentType ?? null,
    phone: a.patientMobile,
    lastStatusAt: a.lastStatusAt,
    ageYears: a.patientAgeYears,
    sex: a.patientSex,
  };
  return { key: a.appointmentId, apt, iso: format(new Date(a.startAt), 'yyyy-MM-dd'), outcome, isMock: false };
}

// Same order as before: by date, then by visit time (the time itself is no longer shown).
const byDateThenTime = (a: PastVisitRow, b: PastVisitRow) =>
  a.iso === b.iso ? a.apt.startAt.localeCompare(b.apt.startAt) : a.iso.localeCompare(b.iso);

export function usePastVisits({ fromIso, toIso, hospitalId, doctorId }: Params) {
  const real = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: fromIso,
    endDate: toIso,
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });

  const rows = useMemo<PastVisitRow[]>(() => {
    if (USE_DOCBOARD_MOCK) {
      return mockVisitsForRange(fromIso, toIso).sort(byDateThenTime);
    }
    return (real.data?.items ?? [])
      .map(toRow)
      .filter((r): r is PastVisitRow => r !== null)
      .sort(byDateThenTime);
  }, [fromIso, toIso, real.data]);

  return {
    rows,
    isLoading: !USE_DOCBOARD_MOCK && real.isLoading,
    isError: !USE_DOCBOARD_MOCK && real.isError,
    isFetching: !USE_DOCBOARD_MOCK && real.isFetching,
    refetch: real.refetch,
  };
}
