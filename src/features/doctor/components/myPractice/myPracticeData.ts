import { useMemo } from 'react';
import { format, startOfDay, subDays } from 'date-fns';
import { useDoctorAppointmentDetails } from '../../hooks/useDoctorAppointmentDetails';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';
import { mockProvider } from './myPracticeMock';
import { periodRange, previousRange, type DayData, type DayProvider, type PeriodKey } from './myPracticeModel';

const ISO = 'yyyy-MM-dd';
const EMPTY: DayData = { treated: 0, newCount: 0, noShow: 0, cancelled: 0 };

/**
 * Mock on: sample data for every filter (region, gender, age, compare).
 * Mock off: only what `doctor-dashboard/appointment-details` can give for the chosen period
 * (treated, new vs returning, no show, cancelled). Region, gender, age need the server call in
 * backend-needs.md section 6, so they are hidden.
 * Keep this off in committed code until the data source for area, gender and age is confirmed.
 */
export const PRACTICE_HAS_BREAKDOWN = USE_DOCBOARD_MOCK;

/** Browser-only states for checking the empty screens: add ?mpstate=<name> while USE_DOCBOARD_MOCK is on. */
export type MockState = 'newdoctor' | 'firstperiod' | 'partial' | 'noperiod' | 'nomatch' | 'error' | null;
const MOCK_STATES = ['newdoctor', 'firstperiod', 'partial', 'noperiod', 'nomatch', 'error'];
const readMockState = (): MockState => {
  if (!USE_DOCBOARD_MOCK || typeof window === 'undefined') return null;
  const v = new URLSearchParams(window.location.search).get('mpstate');
  return v && MOCK_STATES.includes(v) ? (v as MockState) : null;
};

export function useMyPractice({ pre, hospitalId, doctorId }: { pre: PeriodKey; hospitalId: string; doctorId: string }) {
  const mock = useMemo(readMockState, []);
  const [from] = useMemo(() => periodRange(pre, new Date()), [pre]);
  const [pFrom, pTo] = useMemo(() => previousRange(pre, new Date()), [pre]);
  const to = useMemo(() => periodRange(pre, new Date())[1], [pre]);
  const real = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: format(from, ISO),
    endDate: format(to, ISO),
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });
  // Same endpoint, earlier dates: gives the previous period without any server change.
  const prev = useDoctorAppointmentDetails({
    status: 'ALL',
    startDate: format(pFrom, ISO),
    endDate: format(pTo, ISO),
    hospitalId,
    doctorId,
    enabled: !USE_DOCBOARD_MOCK,
  });

  const model = useMemo<{ provider: DayProvider; firstVisit: Date | null; firstVisitKnown: boolean; hasEverVisit: boolean }>(() => {
    const today = startOfDay(new Date());
    if (USE_DOCBOARD_MOCK) {
      if (mock === 'newdoctor') return { provider: () => EMPTY, firstVisit: null, firstVisitKnown: true, hasEverVisit: false };
      if (mock === 'firstperiod') {
        return { provider: (d) => (d < from ? EMPTY : mockProvider(d)), firstVisit: from, firstVisitKnown: true, hasEverVisit: true };
      }
      if (mock === 'partial') {
        const first = subDays(today, 140);
        return { provider: (d) => (d < first ? EMPTY : mockProvider(d)), firstVisit: first, firstVisitKnown: true, hasEverVisit: true };
      }
      if (mock === 'noperiod') {
        return { provider: (d) => (d >= from ? EMPTY : mockProvider(d)), firstVisit: subDays(from, 400), firstVisitKnown: true, hasEverVisit: true };
      }
      if (mock === 'nomatch') {
        return {
          provider: (d) => { const x = mockProvider(d); return x.treated ? { ...x, shareGender: [1, 0, 0] } : x; },
          firstVisit: null, firstVisitKnown: false, hasEverVisit: true,
        };
      }
      return { provider: mockProvider, firstVisit: null, firstVisitKnown: false, hasEverVisit: true };
    }
    const days = new Map<string, DayData>();
    let first: Date | null = null;
    const items = [...(prev.data?.items ?? []), ...(real.data?.items ?? [])];
    for (const a of items) {
      const start = new Date(a.startAt);
      if (!first || start < first) first = start;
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
    // The server gives no "first visit" date and no "any visit ever" flag. So the first visit is only
    // the earliest one inside the two ranges (not exact), and a doctor counts as new only after 24
    // empty months (12 months view, both ranges empty). Backend need: first visit date.
    return {
      provider: (day) => days.get(format(day, ISO)) ?? EMPTY,
      firstVisit: first,
      firstVisitKnown: false,
      hasEverVisit: items.length > 0 || pre !== '12m',
    };
  }, [real.data, prev.data, mock, from, pre]);

  // Spec 4.1: compare only when the first visit is on or before the start of the previous period.
  const firstOnOrBeforePrev = model.firstVisit !== null && startOfDay(model.firstVisit) <= startOfDay(pFrom);
  const comparable = USE_DOCBOARD_MOCK && !model.firstVisitKnown ? true : firstOnOrBeforePrev;
  // Spec 4.2: "Data since" only when the first visit is really known (never guessed from the ranges).
  const dataSince = model.firstVisitKnown && model.firstVisit && startOfDay(model.firstVisit) > startOfDay(from) ? model.firstVisit : null;

  return {
    provider: model.provider,
    comparable,
    dataSince,
    hasEverVisit: model.hasEverVisit,
    isLoading: !USE_DOCBOARD_MOCK && (real.isLoading || prev.isLoading),
    isError: USE_DOCBOARD_MOCK ? mock === 'error' : real.isError || prev.isError,
    refetch: async () => { await Promise.all([real.refetch(), prev.refetch()]); },
  };
}
