import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver, dehydrate, defaultShouldDehydrateQuery } from '@tanstack/react-query';
import {
  appointmentsChanged,
  bindAppointmentSync,
  isAppointmentListQuery,
  liveListOptions,
  touchesAppointments,
  unbindAppointmentSync,
} from './appointmentSync';

afterEach(() => unbindAppointmentSync());

describe('appointment board freshness', () => {
  it('treats saves to appointments, visits and prescriptions as changes, and reads as not', () => {
    expect(touchesAppointments('put', 'appointments/cancel')).toBe(true);
    expect(touchesAppointments('post', 'e-prescription/save')).toBe(true);
    expect(touchesAppointments('POST', 'patient-vitals')).toBe(true);
    expect(touchesAppointments('patch', 'queue/check-in')).toBe(true);
    expect(touchesAppointments('get', 'appointments/details')).toBe(false);
    expect(touchesAppointments('post', 'hr/leave')).toBe(false);
    expect(touchesAppointments(undefined, 'appointments')).toBe(false);
  });

  it('never treats an appointment list as fresh', () => {
    expect(liveListOptions.staleTime).toBe(0);
    expect(liveListOptions.refetchOnMount).toBe('always');
    expect(liveListOptions.refetchOnWindowFocus).toBe('always');
    expect(liveListOptions.refetchInterval).toBeLessThanOrEqual(15_000);
  });

  it('reloads both boards when either one saves a change', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000 } } });
    bindAppointmentSync(qc);
    const board = vi.fn().mockResolvedValue({ items: [] });
    const doc = vi.fn().mockResolvedValue({ items: [] });
    const other = vi.fn().mockResolvedValue([]);
    const watch = (queryKey: unknown[], queryFn: () => Promise<unknown>) =>
      new QueryObserver(qc, { queryKey, queryFn, staleTime: 5 * 60_000 }).subscribe(() => {});
    const stops = [
      watch(['appointmentDetails', 'All', '2026-12-26', '2026-12-26', 'h1'], board),
      watch(['doctorAppointmentDetails', 'Current', '', '', 'h1', 'd1'], doc),
      watch(['departments', 'h1'], other),
    ];
    await vi.waitFor(() => {
      expect(board).toHaveBeenCalledTimes(1);
      expect(doc).toHaveBeenCalledTimes(1);
      expect(other).toHaveBeenCalledTimes(1);
    });
    await vi.waitFor(() => expect(qc.isFetching()).toBe(0));

    appointmentsChanged();

    await vi.waitFor(() => {
      expect(board).toHaveBeenCalledTimes(2);
      expect(doc).toHaveBeenCalledTimes(2);
    });
    expect(other).toHaveBeenCalledTimes(1);
    stops.forEach((s) => s());
    qc.clear();
  });

  it('leaves appointment lists out of the saved offline copy', async () => {
    const qc = new QueryClient();
    await qc.prefetchQuery({ queryKey: ['doctorAppointmentDetails', 'Current'], queryFn: async () => ({ items: [] }) });
    await qc.prefetchQuery({ queryKey: ['departments', 'h1'], queryFn: async () => [] });
    const saved = dehydrate(qc, { shouldDehydrateQuery: (q) => defaultShouldDehydrateQuery(q) && !isAppointmentListQuery(q) });
    expect(saved.queries.map((q) => q.queryKey[0])).toEqual(['departments']);
  });
});
