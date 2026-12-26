import { useMemo } from 'react';
import { format } from 'date-fns';
import { useDoctorAppointmentDetails } from '../../hooks/useDoctorAppointmentDetails';
import type { DoctorAppointmentDetail } from '../../services/doctorApi';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import type { PatientAppointment } from '../DocBoard';
import { mockUpcomingForRange } from './upcomingMock';
import type { UpcomingRow } from './upcomingTypes';

interface Params {
  fromIso: string;
  toIso: string;
  hospitalId: string;
  doctorId: string;
}

function toRow(a: DoctorAppointmentDetail): UpcomingRow {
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
  return { apt, iso: format(new Date(a.startAt), 'yyyy-MM-dd'), isMock: false };
}

const byStart = (a: UpcomingRow, b: UpcomingRow) => new Date(a.apt.startAt).getTime() - new Date(b.apt.startAt).getTime();

/** Upcoming appointments for the chosen dates. Same API call the board already used; cancelled ones are left out. */
export function useUpcoming({ fromIso, toIso, hospitalId, doctorId }: Params) {
  const real = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: fromIso,
    endDate: toIso,
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });

  const rows = useMemo<UpcomingRow[]>(() => {
    const all = USE_DOCBOARD_MOCK ? mockUpcomingForRange(fromIso, toIso) : (real.data?.items ?? []).map(toRow);
    return all
      .filter((r) => r.apt.finalStatusCode !== 'CANCELLED' && r.iso >= fromIso && r.iso <= toIso)
      .sort(byStart);
  }, [fromIso, toIso, real.data]);

  return {
    rows,
    isLoading: !USE_DOCBOARD_MOCK && real.isLoading,
    isError: !USE_DOCBOARD_MOCK && real.isError,
    isFetching: !USE_DOCBOARD_MOCK && real.isFetching,
    refetch: real.refetch,
  };
}
