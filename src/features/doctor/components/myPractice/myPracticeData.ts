import { useMemo } from 'react';
import { format, startOfDay } from 'date-fns';
import { useDoctorAppointmentDetails } from '../../hooks/useDoctorAppointmentDetails';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { mockProvider } from './myPracticeMock';
import { periodRange, type DayData, type DayProvider, type PeriodKey } from './myPracticeModel';

const ISO = 'yyyy-MM-dd';
const EMPTY: DayData = { treated: 0, newCount: 0, noShow: 0, cancelled: 0 };

/**
 * Mock on: sample data for every filter (region, gender, age, compare).
 * Mock off: only what `doctor-dashboard/appointment-details` can give for the chosen period
 * (treated, new vs returning, no show, cancelled). Region, gender, age and compare need the
 * server call in backend-needs.md section 6, so they are hidden.
 */
export const PRACTICE_HAS_BREAKDOWN = USE_DOCBOARD_MOCK;

export function useMyPractice({ pre, hospitalId, doctorId }: { pre: PeriodKey; hospitalId: string; doctorId: string }) {
  const [from, to] = useMemo(() => periodRange(pre, new Date()), [pre]);
  const real = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: format(from, ISO),
    endDate: format(to, ISO),
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });

  const provider = useMemo<DayProvider>(() => {
    if (USE_DOCBOARD_MOCK) return mockProvider;
    const today = startOfDay(new Date());
    const days = new Map<string, DayData>();
    for (const a of real.data?.items ?? []) {
      const start = new Date(a.startAt);
      const key = format(start, ISO);
      const d = days.get(key) ?? { ...EMPTY };
      // D66: Seen = completed, No show = vitals not recorded on a past day, Cancelled = cancelled.
      if (a.finalStatusCode === 'COMPLETED') {
        d.treated += 1;
        if (!/follow/i.test(a.appointmentType || '')) d.newCount += 1;
      } else if (a.finalStatusCode === 'CANCELLED') d.cancelled += 1;
      else if (a.finalStatusCode === 'VITALS_REQUIRED' && startOfDay(start) < today) d.noShow += 1;
      days.set(key, d);
    }
    return (day) => days.get(format(day, ISO)) ?? EMPTY;
  }, [real.data]);

  return {
    provider,
    isLoading: !USE_DOCBOARD_MOCK && real.isLoading,
    isError: !USE_DOCBOARD_MOCK && real.isError,
    refetch: real.refetch,
  };
}
